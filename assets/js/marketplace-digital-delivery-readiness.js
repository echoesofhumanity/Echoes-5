/* Echoes digital delivery readiness — prelaunch validation, no access grants.
 * Real downloads require authenticated server-side entitlement checks and
 * short-lived private object URLs. Never use public GitHub Pages as delivery.
 */
(function(root){"use strict";
 const requiredFormats=["pdf","epub"];
 const isString=x=>typeof x==="string"&&x.trim().length>0;
 const sha=x=>typeof x==="string"&&/^[a-f0-9]{64}$/.test(x);
 function evaluate(product,manifest){
  const missing=[];
  if(!product||!manifest||product.id!==manifest.product_id)
   return Object.freeze({ready:false,missing:Object.freeze(["product_manifest_mismatch"]),checkout_enabled:false});
  if(product.rights_approval!=="approved")missing.push("rights_approval");
  if(!isString(product.license_code))missing.push("license");
  if(!isString(product.territory_policy))missing.push("territory");
  if(manifest.storage_visibility!=="private")missing.push("private_storage");
  if(manifest.access_mode!=="server_entitlement_only")missing.push("server_entitlement");
  if(manifest.malware_scan_status!=="passed")missing.push("malware_scan");
  if(manifest.file_review_status!=="approved")missing.push("file_review");
  const files=Array.isArray(manifest.files)?manifest.files:[];
  for(const format of requiredFormats){
   const file=files.find(f=>f&&f.format===format);
   if(!file||!isString(file.private_object_key)||!sha(file.sha256_hex)||
      !Number.isSafeInteger(file.size_bytes)||file.size_bytes<=0||
      (format==="pdf"&&file.mime_type!=="application/pdf")||
      (format==="epub"&&file.mime_type!=="application/epub+zip"))
     missing.push(format+"_verified_private_file");
  }
  return Object.freeze({ready:missing.length===0,missing:Object.freeze(missing),checkout_enabled:false});
 }
 root.EchoesDigitalDeliveryReadiness=Object.freeze({evaluate});
})(typeof window!=="undefined"?window:globalThis);
