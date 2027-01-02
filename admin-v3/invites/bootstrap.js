(function(){
'use strict';
let h=new URLSearchParams(location.hash.slice(1));
try{history.replaceState(null,'',location.pathname)}catch{h=null}
let x=h&&[...h.keys()].length===2&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(h.get('invite')||'')&&/^[0-9a-f]{64}$/.test(h.get('code')||'')?{id:h.get('invite'),token:h.get('code')}:null;
h=null;window.eohTakeInvitation=()=>{const result=x;x=null;delete window.eohTakeInvitation;return result};
})();
