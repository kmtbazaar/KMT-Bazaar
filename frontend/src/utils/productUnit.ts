function valueText(...values: any[]): string {
  for (const value of values) {
    if (typeof value === "string" && value.trim()) return value.trim();
    if (typeof value === "number" && Number.isFinite(value) && value > 0) return String(value);
    if (value && typeof value === "object") {
      const nested = valueText(value.value, value.label, value.text, value.name, value.selected_value);
      if (nested) return nested;
    }
  }
  return "";
}

function readAttribute(source: any, pattern: RegExp): string {
  if (!source || typeof source !== "object") return "";
  if (Array.isArray(source)) {
    for (const item of source) {
      if (!item || typeof item !== "object") continue;
      const key = String(item.key ?? item.label ?? item.name ?? item.attribute ?? "");
      if (pattern.test(key)) {
        const result = valueText(item.value ?? item.selected_value ?? item.text ?? item.val);
        if (result) return result;
      }
    }
    return "";
  }
  for (const [key, value] of Object.entries(source)) {
    if (pattern.test(key)) {
      const result = valueText(value);
      if (result) return result;
    }
  }
  return "";
}

/**
 * Resolve the customer-facing pack/variant label from both current and legacy
 * product records. Variant labels are preferred over a generic unit so mobile
 * listings can show RAM/storage configurations even when product.unit is blank.
 */
export function getProductUnitLabel(product: any): string {
  if (!product || typeof product !== "object") return "";

  const variants = Array.isArray(product.variants) ? product.variants : [];
  const categoryIdentity = [
    product.category_name,
    product.categoryName,
    product.category,
    product.store_category,
    product.item_category,
  ].filter(Boolean).join(" ");
  const hasFashionCategory = /(clothing|fashion|apparel|garment|wear|shirt|jeans|textile|kurta|dress|shoe|footwear)/i.test(categoryIdentity);
  const hasFashionSizeVariant = variants.some((variant: any) => {
    const unit = valueText(variant?.unit, variant?.unit_label, variant?.pack_size, variant?.size);
    return /^(XS|S|M|L|XL|XXL|XXXL|[2-6]XL|[5-9]|1[0-4]|2[6-9]|[3-5][0-9]|60|UK\s*\d{1,2}|FREE\s*SIZE|ONE\s*SIZE)$/i.test(unit);
  });
  if (variants.length && (hasFashionCategory || hasFashionSizeVariant)) {
    const sizes: string[] = [];
    const seenSizes = new Set<string>();
    for (const variant of variants) {
      const size = valueText(variant?.unit, variant?.unit_label, variant?.pack_size, variant?.size);
      const key = size.toLocaleLowerCase();
      if (size && !seenSizes.has(key)) {
        seenSizes.add(key);
        sizes.push(size);
      }
    }
    if (sizes.length > 1) return `Sizes: ${sizes.join(", ")}`;
    if (sizes.length === 1) return `Size: ${sizes[0]}`;
  }

  const sources = [
    product.attributes,
    product.specifications,
    product.product_attributes,
    product.additional_attributes,
    product.details,
  ];

  const ram = valueText(
    product.ram, product.ram_size, product.memory, product.memory_size
  ) || sources.map((source) => readAttribute(source, /ram|memory/i)).find(Boolean) || "";
  const storage = valueText(
    product.storage, product.storage_size, product.internal_storage, product.rom
  ) || sources.map((source) => readAttribute(source, /storage|rom/i)).find(Boolean) || "";

  if (ram) {
    const ramLabel = /ram/i.test(ram) ? ram : `${ram} RAM`;
    return storage ? `${ramLabel} / ${storage}` : ramLabel;
  }

  const directLabel = valueText(
    product.unit,
    product.quantity_label,
    product.unit_label,
    product.unit_name,
    product.pack_size,
    product.size,
    product.weight,
    product.volume,
    typeof product.quantity === "string" ? product.quantity : ""
  );
  const directLabelIsGeneric = ["standard", "default", "other", "na", "n/a"].includes(directLabel.toLowerCase());
  if (directLabel && !directLabelIsGeneric) return directLabel;

  const preferredVariant = variants.find((variant: any) => variant?.is_default || variant?.is_active)
    || variants.find((variant: any) => valueText(variant?.unit, variant?.unit_label, variant?.pack_size, variant?.size))
    || variants[0];
  const variantLabel = valueText(
    preferredVariant?.unit,
    preferredVariant?.quantity_label,
    preferredVariant?.unit_label,
    preferredVariant?.pack_size,
    preferredVariant?.size,
    preferredVariant?.value,
    preferredVariant?.label,
    preferredVariant?.option
  );
  if (variantLabel) return variantLabel;


  const variantText = valueText(product.variant, product.variant_name, product.variant_label);
  if (variantText) return variantText;

  const fallbackRam = sources.map((source) => readAttribute(source, /ram|memory/i)).find(Boolean) || "";
  const fallbackStorage = sources.map((source) => readAttribute(source, /storage|rom/i)).find(Boolean) || "";
  if (fallbackRam) return fallbackStorage ? `${fallbackRam} RAM / ${fallbackStorage}` : `RAM ${fallbackRam}`;
  return "";
}
