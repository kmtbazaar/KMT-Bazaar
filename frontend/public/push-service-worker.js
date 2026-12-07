/* KMT Bazaar web push service worker */
self.addEventListener("push",(event)=>{
  let payload={};
  try{payload=event.data?event.data.json():{};}
  catch{payload={body:event.data?event.data.text():""};}
  const data=payload.data||{url:"/notifications"};
  const options={
    body:payload.body||"You have a new order update.",
    icon:"/favicon.ico",
    badge:"/favicon.ico",
    data,
    tag:data.order_id?`kmt-order-${data.order_id}-${data.status||"update"}`:"kmt-bazaar-update",
    renotify:true
  };
  event.waitUntil(self.registration.showNotification(payload.title||"KMT Bazaar",options));
});
self.addEventListener("notificationclick",(event)=>{
  event.notification.close();
  const target=new URL((event.notification.data&&event.notification.data.url)||"/notifications",self.location.origin);
  if(target.origin!==self.location.origin)return;
  event.waitUntil(self.clients.matchAll({type:"window",includeUncontrolled:true}).then(clients=>{
    for(const client of clients){
      if("focus" in client)return client.navigate(target.href).then(()=>client.focus());
    }
    return self.clients.openWindow(target.href);
  }));
});
