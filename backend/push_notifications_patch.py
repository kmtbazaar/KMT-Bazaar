#!/usr/bin/env python3
"""Idempotently add KMT Bazaar customer web/Expo push delivery to FastAPI source."""
from __future__ import annotations

import argparse
from pathlib import Path


def replace_once(source: str, old: str, new: str, label: str) -> str:
    count = source.count(old)
    if count != 1:
        raise RuntimeError(f"{label}: expected exactly one source match, found {count}")
    return source.replace(old, new, 1)


PUSH_BLOCK = r'''
# KMT_PUSH_NOTIFICATIONS_BEGIN
class PushSubscriptionIn(BaseModel):
    platform: str
    token: Optional[str] = None
    subscription: Optional[Dict[str, Any]] = None


class PushSubscriptionUnregisterIn(BaseModel):
    subscription_id: str


def _web_push_vapid_private_key() -> Optional[str]:
    encoded = os.getenv("WEB_PUSH_VAPID_PRIVATE_KEY_B64", "").strip()
    if not encoded:
        return None
    try:
        return base64.b64decode(encoded, validate=True).decode("utf-8")
    except Exception:
        logging.exception("Invalid WEB_PUSH_VAPID_PRIVATE_KEY_B64 configuration")
        return None


@api.get("/notifications/push-config")
async def notifications_push_config(current=Depends(get_current_user)):
    public_key = os.getenv("WEB_PUSH_VAPID_PUBLIC_KEY", "").strip()
    private_key = _web_push_vapid_private_key()
    return {
        "web_push_enabled": bool(public_key and private_key),
        "web_vapid_public_key": public_key if public_key and private_key else None,
        "expo_push_enabled": True,
    }


@api.post("/notifications/push-subscriptions")
async def register_push_subscription(data: PushSubscriptionIn, current=Depends(get_current_user)):
    if current.get("role") != "customer":
        raise HTTPException(status_code=403, detail="Push registration is available for customer accounts only.")

    platform = str(data.platform or "").strip().lower()
    if platform not in {"web", "expo"}:
        raise HTTPException(status_code=400, detail="Unsupported push platform.")

    subscription_payload = None
    token = None
    if platform == "web":
        if not os.getenv("WEB_PUSH_VAPID_PUBLIC_KEY") or not _web_push_vapid_private_key():
            raise HTTPException(status_code=503, detail="Browser push is not configured on this server yet.")
        subscription_payload = data.subscription or {}
        endpoint = str(subscription_payload.get("endpoint") or "").strip()
        parsed_endpoint = urlsplit(endpoint)
        host = (parsed_endpoint.hostname or "").lower()
        allowed_hosts = (
            "fcm.googleapis.com",
            "updates.push.services.mozilla.com",
            "push.services.mozilla.com",
            "web.push.apple.com",
        )
        if parsed_endpoint.scheme != "https" or not host or not any(
            host == allowed or host.endswith("." + allowed) for allowed in allowed_hosts
        ):
            raise HTTPException(status_code=400, detail="Invalid browser push endpoint.")
        keys = subscription_payload.get("keys")
        if not isinstance(keys, dict) or not keys.get("p256dh") or not keys.get("auth"):
            raise HTTPException(status_code=400, detail="Browser push subscription keys are incomplete.")
        identity = endpoint
    else:
        token = str(data.token or "").strip()
        if not (token.startswith("ExponentPushToken[") or token.startswith("ExpoPushToken[")):
            raise HTTPException(status_code=400, detail="Invalid Expo push token.")
        identity = token

    subscription_id = hashlib.sha256(f"{platform}:{identity}".encode("utf-8")).hexdigest()
    record = {
        "id": subscription_id,
        "user_id": current["id"],
        "platform": platform,
        "token": token,
        "subscription": subscription_payload,
        "enabled": True,
        "updated_at": now_iso(),
    }
    await db.push_subscriptions.replace_one({"id": subscription_id}, record, upsert=True)
    return {"ok": True, "id": subscription_id, "platform": platform}


@api.post("/notifications/push-subscriptions/unregister")
async def unregister_push_subscription(data: PushSubscriptionUnregisterIn, current=Depends(get_current_user)):
    await db.push_subscriptions.delete_one({"id": data.subscription_id, "user_id": current["id"]})
    return {"ok": True}


async def _dispatch_push_to_user(user_id: str, title: str, body: str, data: Optional[Dict[str, Any]] = None):
    subscriptions = await db.push_subscriptions.find(
        {"user_id": user_id, "enabled": True},
        {"_id": 0},
    ).to_list(50)
    if not subscriptions:
        return

    payload_data = data or {"url": "/notifications"}
    private_key = _web_push_vapid_private_key()
    public_key = os.getenv("WEB_PUSH_VAPID_PUBLIC_KEY", "").strip()
    subject = os.getenv("WEB_PUSH_VAPID_SUBJECT", "mailto:admin@kmtbazaar.com").strip()

    async def send_one(item: Dict[str, Any]):
        if item.get("platform") == "expo":
            token_value = item.get("token")
            if not token_value:
                return
            try:
                async with httpx.AsyncClient(timeout=8.0) as client:
                    response = await client.post(
                        "https://exp.host/--/api/v2/push/send",
                        json={
                            "to": token_value,
                            "title": title,
                            "body": body,
                            "sound": "default",
                            "channelId": "default",
                            "data": payload_data,
                        },
                        headers={"Accept": "application/json", "Content-Type": "application/json"},
                    )
                response.raise_for_status()
                tickets = response.json().get("data", [])
                if isinstance(tickets, dict):
                    tickets = [tickets]
                for ticket in tickets if isinstance(tickets, list) else []:
                    details = ticket.get("details") or {}
                    if ticket.get("status") == "error" and details.get("error") == "DeviceNotRegistered":
                        await db.push_subscriptions.update_one(
                            {"id": item["id"]},
                            {"$set": {"enabled": False, "updated_at": now_iso()}},
                        )
            except Exception:
                logging.exception("Expo push failed for subscription %s", item.get("id"))
            return

        if item.get("platform") == "web" and private_key and public_key:
            try:
                from pywebpush import webpush
                await asyncio.wait_for(
                    asyncio.to_thread(
                        webpush,
                        subscription_info=item["subscription"],
                        data=json.dumps({"title": title, "body": body, "data": payload_data}),
                        vapid_private_key=private_key,
                        vapid_claims={"sub": subject},
                    ),
                    timeout=10.0,
                )
            except Exception as exc:
                status_code = getattr(getattr(exc, "response", None), "status_code", None)
                if status_code in {404, 410}:
                    await db.push_subscriptions.update_one(
                        {"id": item["id"]},
                        {"$set": {"enabled": False, "updated_at": now_iso()}},
                    )
                logging.warning(
                    "Web push failed for %s (status=%s): %s",
                    item.get("id"), status_code, str(exc)[:300],
                )

    await asyncio.gather(*(send_one(item) for item in subscriptions), return_exceptions=True)


async def _create_user_notification(
    user_id: str,
    title: str,
    body: str,
    notification_type: str = "order",
    data: Optional[Dict[str, Any]] = None,
):
    notification = {
        "id": str(uuid.uuid4()),
        "user_id": user_id,
        "title": title,
        "body": body,
        "type": notification_type,
        "read": False,
        "created_at": now_iso(),
    }
    await db.notifications.insert_one(dict(notification))
    try:
        await _dispatch_push_to_user(user_id, title, body, data or {"url": "/notifications"})
    except Exception:
        # Push failures must never roll back an already committed order/status change.
        logging.exception("Push dispatch failed; persisted notification remains available.")
    return notification
# KMT_PUSH_NOTIFICATIONS_END
'''


def patch_source(source: str) -> str:
    if "# KMT_PUSH_NOTIFICATIONS_BEGIN" in source:
        if "# KMT_PUSH_NOTIFICATIONS_END" not in source:
            raise RuntimeError("Partial KMT push patch found; refusing to layer another patch.")
        return source

    source = replace_once(source, "import base64\nimport hashlib\n",
                          "import base64\nimport json\nimport hashlib\n", "JSON import")
    source = replace_once(source, "import os\nfrom dotenv import load_dotenv",
                          "import os\nfrom urllib.parse import urlsplit\nfrom dotenv import load_dotenv", "URL parser import")

    unread = '''@api.get("/notifications/unread-count")
async def unread_count(current=Depends(get_current_user)):
    c = await db.notifications.count_documents({"user_id": current["id"], "read": False})
    return {"count": c}


# ------------------ TRAVEL / BANNER PAGES ------------------'''
    inserted = unread.replace(
        "\n\n\n# ------------------ TRAVEL / BANNER PAGES ------------------",
        "\n\n\n" + PUSH_BLOCK + "\n\n\n# ------------------ TRAVEL / BANNER PAGES ------------------",
    )
    source = replace_once(source, unread, inserted, "Push API insertion")

    source = replace_once(source, '''    # Create notification
    await db.notifications.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": current["id"],
        "title": "Order placed",
        "body": f"Your order {order_no} has been placed successfully.",
        "type": "order",
        "read": False,
        "created_at": now_iso(),
    })''', '''    # Persist order confirmation and notify registered customer devices.
    await _create_user_notification(
        current["id"],
        "Order confirmed",
        f"Your order {order_no} was placed successfully. We will notify you when its status changes.",
        "order",
        {"url": "/notifications", "order_id": order_id, "status": "pending"},
    )''', "Checkout notification")

    source = replace_once(source, '''    # notify customer
    await db.notifications.insert_one({
        "id": str(uuid.uuid4()), "user_id": o["user_id"],
        "title": f"Order {data.status.replace('_',' ').title()}",
        "body": f"Order {o['order_no']} is now {data.status.replace('_',' ')}",
        "type": "order", "read": False, "created_at": now_iso(),
    })''', '''    status_label = data.status.replace("_", " ").title()
    titles = {
        "accepted": "Order accepted",
        "rejected": "Order rejected",
        "out_for_delivery": "Out for delivery",
        "delivered": "Order delivered",
    }
    bodies = {
        "accepted": f"Your order {o['order_no']} has been accepted.",
        "rejected": f"Your order {o['order_no']} was rejected.",
        "out_for_delivery": f"Your order {o['order_no']} is on the way!",
        "delivered": f"Your order {o['order_no']} has been delivered.",
    }
    await _create_user_notification(
        o["user_id"],
        titles.get(data.status, f"Order {status_label}"),
        bodies.get(data.status, f"Order {o['order_no']} is now {status_label.lower()}."),
        "delivery" if data.status in {"out_for_delivery", "delivered"} else "order",
        {"url": "/notifications", "order_id": order_id, "status": data.status},
    )''', "Admin status notification")

    source = replace_once(source, '''    await db.notifications.insert_one({
        "id": str(uuid.uuid4()), "user_id": o["user_id"], "title": "Out for delivery",
        "body": f"Your order {o['order_no']} is on the way!", "type": "delivery", "read": False, "created_at": now_iso(),
    })''', '''    await _create_user_notification(
        o["user_id"], "Out for delivery", f"Your order {o['order_no']} is on the way!",
        "delivery", {"url": "/notifications", "order_id": order_id, "status": "out_for_delivery"},
    )''', "Delivery claim")

    source = replace_once(source, '''    await db.notifications.insert_one({
        "id": str(uuid.uuid4()), "user_id": o["user_id"], "title": "Order delivered",
        "body": f"Your order {o['order_no']} has been delivered. Enjoy!", "type": "delivery", "read": False, "created_at": now_iso(),
    })''', '''    await _create_user_notification(
        o["user_id"], "Order delivered", f"Your order {o['order_no']} has been delivered.",
        "delivery", {"url": "/notifications", "order_id": order_id, "status": "delivered"},
    )''', "Delivery delivered")

    source = replace_once(source, '''    await db.notifications.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": o["user_id"],
        "title": "Order accepted",
        "body": f"Your order {o['order_no']} has been accepted by the vendor.",
        "type": "order",
        "read": False,
        "created_at": now_iso(),
    })''', '''    await _create_user_notification(
        o["user_id"], "Order accepted",
        f"Your order {o['order_no']} has been accepted by the vendor.",
        "order", {"url": "/notifications", "order_id": order_id, "status": "accepted"},
    )''', "Vendor accept")

    source = replace_once(source, '''    await db.notifications.insert_one({
        "id": str(uuid.uuid4()),
        "user_id": o["user_id"],
        "title": "Order rejected",
        "body": f"Your order {o['order_no']} has been rejected by the vendor.",
        "type": "order",
        "read": False,
        "created_at": now_iso(),
    })''', '''    await _create_user_notification(
        o["user_id"], "Order rejected",
        f"Your order {o['order_no']} has been rejected by the vendor.",
        "order", {"url": "/notifications", "order_id": order_id, "status": "rejected"},
    )''', "Vendor reject")

    source = replace_once(source, '''        db.notifications.create_index([("user_id", 1), ("read", 1)]),
        db.settings.create_index("id", unique=True),''', '''        db.notifications.create_index([("user_id", 1), ("read", 1)]),
        db.push_subscriptions.create_index("id", unique=True),
        db.push_subscriptions.create_index([("user_id", 1), ("enabled", 1)]),
        db.settings.create_index("id", unique=True),''', "Push indexes")

    compile(source, "<kmt-push>", "exec")
    return source


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("target")
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    target = Path(args.target)
    original = target.read_text(encoding="utf-8")
    updated = patch_source(original)
    if args.check:
        print("KMT_PUSH_NOTIFICATION_PATCH_VALIDATION_PASS")
        return
    if updated != original:
        target.write_text(updated, encoding="utf-8")
    print("KMT_PUSH_NOTIFICATION_PATCH_APPLIED")


if __name__ == "__main__":
    main()
