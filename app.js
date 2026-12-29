(() => {
const cfg=window.VAYGO_SUPABASE_CONFIG||{};
const configured=!!(cfg.url&&cfg.anonKey&&!cfg.url.includes('YOUR_')&&!cfg.anonKey.includes('YOUR_'));
const db=configured&&window.supabase?window.supabase.createClient(cfg.url,cfg.anonKey):null;
const $=id=>document.getElementById(id);
const today=new Date(),localToday=new Date(today.getTime()-today.getTimezoneOffset()*60000).toISOString().slice(0,10);

$('year').textContent=new Date().getFullYear();
async function applyHomepageContent(){
 if(!db)return;
 const {data,error}=await db.from('site_content').select('content').eq('content_key','homepage').maybeSingle();
 if(error||!data?.content)return;
 const c=data.content,hero=document.querySelector('.hero');
 const eyebrow=document.querySelector('.hero-content .eyebrow');
 const h1=document.querySelector('.hero h1');
 const copy=document.querySelector('.hero-copy');
 if(eyebrow&&c.eyebrow)eyebrow.textContent=c.eyebrow;
 if(h1&&(c.title_line_1||c.title_line_2)){h1.replaceChildren();h1.append(document.createTextNode(c.title_line_1||''));if(c.title_line_2){h1.append(document.createElement('br'));const em=document.createElement('em');em.textContent=c.title_line_2;h1.append(em);}}
 if(copy&&c.description)copy.textContent=c.description;
 if(hero&&c.hero_image_url){const safe=String(c.hero_image_url).replace(/["\\\\]/g,'');hero.style.backgroundImage="linear-gradient(115deg,rgba(10,27,52,.90),rgba(16,42,72,.66)),url('"+safe+"')";hero.style.backgroundPosition='center';hero.style.backgroundSize='cover';}
 if(c.logo_url){document.querySelectorAll('.brand img').forEach(img=>{img.src=c.logo_url;img.style.width='auto';img.style.maxWidth='150px';img.style.maxHeight='42px';img.style.objectFit='contain';});}
 const footer=document.querySelector('footer>p');if(footer&&c.footer_tagline)footer.textContent=c.footer_tagline;
}

 
let activeKind='stay',selectedProduct=null,currentUser=null,accountMode='signin',lastBookingId=null,lastBookingTotal=0,lastBookingCurrency='USD',activeBankAccounts=[];
const kindMap={Stays:'stay',Tours:'tour',Transfers:'transfer','Car rental':'car_rental',Packages:'package'};
document.querySelectorAll('.tab').forEach(tab=>tab.addEventListener('click',()=>{document.querySelectorAll('.tab').forEach(t=>t.classList.remove('active'));tab.classList.add('active');activeKind=kindMap[tab.dataset.kind]||'stay';$('search-feedback').textContent='Search '+tab.dataset.kind.toLowerCase()+' on VAYGO.';}));
function el(tag,cls,text){const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function money(value,currency='USD'){try{return new Intl.NumberFormat(undefined,{style:'currency',currency}).format(Number(value||0));}catch{return Number(value||0).toFixed(2)+' '+currency;}}
function renderProducts(rows){
 const wrap=$('search-results'),grid=$('results-grid');grid.replaceChildren();$('results-count').textContent=rows.length+' listing(s)';wrap.hidden=false;
 if(!rows.length){grid.append(el('p','form-note','No published listings match this search yet. Please try another destination or check back soon.'));return;}
 rows.forEach(p=>{const card=el('article','result-card'),img=el('div','result-image');if(p.image_urls&&p.image_urls[0])img.style.backgroundImage='url("'+String(p.image_urls[0]).replace(/["\\]/g,'')+'")';else img.textContent='VAYGO';const body=el('div','result-body'),meta=el('p','result-meta',(p.type||'').replace('_',' ').toUpperCase()+' · '+(p.location||'Flexible location')),title=el('h3','',p.title),desc=el('p','result-description',p.description||'Discover this VAYGO travel option.'),price=el('strong','result-price',money(p.price,p.currency)+' '),unit=el('small','', 'per listing'),button=el('button','search-button result-book','Request booking');price.append(unit);button.type='button';button.addEventListener('click',()=>openBooking(p));body.append(meta,title,desc,price,button);card.append(img,body);grid.append(card);});
}
async function search(){
 const feedback=$('search-feedback');if(!db){feedback.textContent='VAYGO search is not configured. Please try again later.';return;}
 const place=$('destination').value.trim();feedback.textContent='Searching published VAYGO listings…';
 let q=db.from('products').select('id,type,title,slug,description,provider_name,location,price,currency,inventory_count,image_urls,attributes').eq('is_published',true).order('created_at',{ascending:false}).limit(60);
 if(activeKind)q=q.eq('type',activeKind);
 if(place){const safe=place.replace(/[,%()\"']/g,' ').replace(/[*]/g,' ').trim();if(safe)q=q.or('title.ilike.%'+safe+'%,location.ilike.%'+safe+'%,description.ilike.%'+safe+'%');}
 const {data,error}=await q;if(error){feedback.textContent='Search failed: '+error.message;return;}
 feedback.textContent='Showing published listings only. Dates and inventory are subject to provider confirmation.';renderProducts(data||[]);
}
$('search-form').addEventListener('submit',e=>{e.preventDefault();search();});
async function loadDestinationCards(){
 const grid=document.querySelector('.destination-grid');
 if(!db||!grid)return;
 const {data,error}=await db.from('destinations').select('name,country,description,image_url').eq('is_published',true).order('name').limit(12);
 if(error||!data?.length)return;
 grid.replaceChildren();
 data.forEach(d=>{
  const card=el('article','destination-card');
  card.tabIndex=0;card.setAttribute('role','button');
  card.setAttribute('aria-label','Search travel options in '+d.name);
  if(d.image_url)card.style.backgroundImage='url("'+String(d.image_url).replace(/["\\\\]/g,'')+'")';
  else card.style.backgroundImage='linear-gradient(145deg,#23435a,#101f3a)';
  const content=el('div',''),tag=el('span','card-tag','DISCOVER LAOS'),title=el('h3','',d.name),country=el('p','',d.country||'Laos');
  content.append(tag,title,country);card.append(content);
  const choose=()=>{ $('destination').value=d.name;activeKind=null;document.querySelectorAll('.tab').forEach(t=>t.classList.remove('active'));$('search-feedback').textContent='Searching all published VAYGO services in '+d.name+'…';document.querySelector('#explore')?.scrollIntoView({behavior:'smooth',block:'start'});search(); };
  card.addEventListener('click',choose);
  card.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();choose();}});
  grid.append(card);
 });
}

document.querySelectorAll('[data-service-kind]').forEach(card=>card.addEventListener('click',()=>{const kind=card.dataset.serviceKind;document.querySelectorAll('.tab').forEach(t=>{const active=t.dataset.kind===kind;t.classList.toggle('active',active);if(active){activeKind=kindMap[kind]||'stay';$('search-feedback').textContent='Search '+kind.toLowerCase()+' on VAYGO.';}});}));
async function loadBookingRoomTypes(p){
 const wrap=$('booking-room-wrap'),select=$('booking-room');wrap.hidden=true;select.replaceChildren();
 if(p.type!=='stay')return;
 wrap.hidden=false;
 const {data,error}=await db.from('hotel_room_types').select('id,name,description,max_occupancy,base_price,currency').eq('product_id',p.id).eq('is_active',true).order('base_price');
 if(error||!data?.length){$('booking-feedback').textContent='This hotel has not published room types and dated availability yet. Please contact VAYGO.';return;}
 data.forEach(r=>{const o=document.createElement('option');o.value=r.id;o.textContent=r.name+' · '+money(r.base_price,r.currency)+' / night · up to '+r.max_occupancy;select.append(o);});
 await updateBookingQuote();
}
async function updateBookingQuote(){
 if(!selectedProduct)return;
 const p=selectedProduct,start=$('booking-start').value,end=$('booking-end').value,qty=p.type==='stay'?Number($('booking-rooms').value||1):1;
 if(p.type==='stay'){
  const roomId=$('booking-room').value;if(!roomId||!start||!end||end<=start){$('booking-price').textContent='Select a room type and check-in/check-out dates';return;}
  const {data:room}=await db.from('hotel_room_types').select('base_price,currency,max_occupancy').eq('id',roomId).maybeSingle();
  if(!room)return;
  const {data:days,error}=await db.from('hotel_room_inventory').select('stay_date,available_rooms,price_override,is_closed,min_stay').eq('room_type_id',roomId).gte('stay_date',start).lt('stay_date',end).order('stay_date');
  const nights=Math.round((new Date(end+'T00:00:00')-new Date(start+'T00:00:00'))/86400000);
  if(error||!days||days.length!==nights){$('booking-price').textContent='Availability not published for every selected night';return;}
  if(days.some(d=>d.is_closed||d.available_rooms<qty||nights<d.min_stay)){$('booking-price').textContent='Not available for these dates or room count';return;}
  const total=days.reduce((s,d)=>s+Number(d.price_override??room.base_price)*qty,0);
  $('booking-price').textContent=money(total,room.currency)+' estimated · '+nights+' night(s) · '+qty+' room(s)';
 }else if(['tour','transfer','car_rental'].includes(p.type)){
  if(!start){$('booking-price').textContent=money(p.price,p.currency)+' · choose a service date';return;}
  const {data:d,error}=await db.from('provider_availability').select('available_units,price_override,is_closed').eq('product_id',p.id).eq('service_date',start).maybeSingle();
  if(error||!d||d.is_closed||d.available_units<1){$('booking-price').textContent='No provider availability published for this date';return;}
  $('booking-price').textContent=money(d.price_override??p.price,p.currency)+' estimated · '+d.available_units+' available';
 }else $('booking-price').textContent=money(p.price,p.currency)+' · subject to VAYGO confirmation';
}
function openBooking(p){
 selectedProduct=p;
 if(!currentUser){$('account-feedback').textContent='Please sign in or create an account before requesting a booking.';$('account').showModal();return;}
 $('booking-form').hidden=false;$('manual-payment-step').hidden=true;
 $('payment-proof-form').reset();$('payment-proof-form').querySelector('button').disabled=false;
 $('booking-title').textContent=p.title;$('booking-price').textContent=money(p.price,p.currency)+' · '+(p.type||'').replace('_',' ');
 $('booking-name').value=currentUser.user_metadata?.full_name||'';$('booking-email').value=currentUser.email||'';$('booking-feedback').textContent='';
 $('booking-start').value='';$('booking-end').value='';$('booking-room-wrap').hidden=true;
 $('booking-start').required=['stay','tour','transfer','car_rental'].includes(p.type);
 $('booking-end').required=p.type==='stay';
 $('booking-dialog').showModal();
 if(p.type==='stay')loadBookingRoomTypes(p);
}
$('booking-start').addEventListener('change',updateBookingQuote);
$('booking-end').addEventListener('change',updateBookingQuote);
$('booking-room').addEventListener('change',updateBookingQuote);
$('booking-rooms').addEventListener('change',updateBookingQuote);

$('booking-form').addEventListener('submit',async e=>{
 e.preventDefault();if(!db||!currentUser||!selectedProduct)return;
 const start=$('booking-start').value||null,end=$('booking-end').value||null;
 const isStay=selectedProduct.type==='stay',quantity=isStay?Number($('booking-rooms').value||1):1;
 if(['stay','tour','transfer','car_rental'].includes(selectedProduct.type)&&!start){$('booking-feedback').textContent='Please choose a travel date.';return;}
 if(isStay&&(!end||end<=start||!$('booking-room').value)){$('booking-feedback').textContent='Choose a room type and valid check-in/check-out dates.';return;}
 if(start&&end&&end<start){$('booking-feedback').textContent='End date must be on or after start date.';return;}
 $('booking-feedback').textContent='Checking availability and submitting booking request…';
 const item={product_id:selectedProduct.id,quantity};
 if(isStay)item.room_type_id=$('booking-room').value;
 const {data,error}=await db.rpc('create_booking',{p_items:[item],p_customer_name:$('booking-name').value.trim(),p_customer_email:$('booking-email').value.trim(),p_customer_phone:$('booking-phone').value.trim()||null,p_travel_start:start,p_travel_end:end,p_travelers:Number($('booking-travelers').value),p_notes:$('booking-notes').value.trim()||null});
 if(error){$('booking-feedback').textContent='Booking could not be submitted: '+error.message+' (the database booking function may still need to be installed).';return;}
 const booking=Array.isArray(data)?data[0]:data;lastBookingId=booking?.booking_id||booking?.id||null;lastBookingTotal=Number(booking?.total||0);lastBookingCurrency=(booking?.currency||selectedProduct.currency||'USD').trim().toUpperCase();
 if(!lastBookingId){$('booking-feedback').textContent='Booking response was incomplete. Please contact VAYGO support before paying.';return;}
 $('booking-feedback').textContent='Booking request received. Reference: '+(booking.booking_reference||'VAYGO booking')+'. Total: '+money(lastBookingTotal,lastBookingCurrency)+'. Status: pending. Choose a bank account below to pay manually.';
 $('booking-form').hidden=true;$('manual-payment-step').hidden=false;
 $('payment-proof-form').reset();$('payment-proof-form').querySelector('button').disabled=false;
 await loadManualBankAccounts();
 await loadBookings(); 
});

async function resumePayment(b){
 if(!currentUser)return;
 lastBookingId=b.id;lastBookingTotal=Number(b.total||0);lastBookingCurrency=(b.currency||'USD').trim().toUpperCase();selectedProduct=null;
 $('booking-title').textContent='Complete payment · '+b.booking_reference;
 $('booking-price').textContent=money(lastBookingTotal,lastBookingCurrency);
 $('booking-form').hidden=true;$('booking-feedback').textContent='Your booking request is '+b.status+'. Submit the transfer details below; VAYGO will verify the deposit manually.';
 $('manual-payment-step').hidden=false;$('payment-feedback').textContent='';
 $('payment-proof-form').reset();$('payment-proof-form').querySelector('button').disabled=false;
 $('booking-dialog').showModal();await loadManualBankAccounts();
}
async function loadManualBankAccounts(){
 const select=$('payment-bank'),details=$('payment-bank-details');select.replaceChildren();details.textContent='Loading bank accounts…';activeBankAccounts=[];
 if(!db){details.textContent='Payment service unavailable.';return;}
 const {data,error}=await db.from('bank_accounts').select('id,bank_name,account_name,account_number,currency,qr_image_url,instructions').eq('is_active',true).order('bank_name');
 if(error){details.textContent='Manual payment setup is not available yet. Please contact VAYGO.';return;}
 activeBankAccounts=data||[];
 if(!activeBankAccounts.length){details.textContent='No bank account has been added yet. Please contact VAYGO for payment instructions.';return;}
 activeBankAccounts.forEach(b=>{const option=document.createElement('option');option.value=b.id;option.textContent=b.bank_name+' · '+b.currency.trim();select.append(option);});
 function show(){const b=activeBankAccounts.find(x=>x.id===select.value);details.replaceChildren();if(!b)return;[b.bank_name,b.account_name,'Account: '+b.account_number,'Currency: '+b.currency.trim(),b.instructions||''].forEach(t=>details.append(el('p','',t)));if(b.qr_image_url){const img=document.createElement('img');img.src=b.qr_image_url;img.alt=b.bank_name+' payment QR code';img.loading='lazy';img.style.maxWidth='220px';img.style.width='100%';details.append(img);}}
 select.onchange=show;show();
}
$('payment-proof-form').addEventListener('submit',async e=>{
 e.preventDefault();if(!db||!currentUser||!lastBookingId){$('payment-feedback').textContent='Booking reference is missing. Please contact VAYGO support.';return;}
 const bank=activeBankAccounts.find(x=>x.id===$('payment-bank').value);if(!bank){$('payment-feedback').textContent='No bank account is available. Please contact VAYGO.';return;}
 const amount=Number(lastBookingTotal||0),currency=lastBookingCurrency;
 if(!amount||currency!==bank.currency.trim().toUpperCase()){$('payment-feedback').textContent='Please contact VAYGO to confirm the payment amount and currency for this booking.';return;}
 $('payment-feedback').textContent='Submitting transfer details…';
 let proofPath=null;const proofFile=$('payment-proof-file').files?.[0];
 if(proofFile){
  if(!['image/jpeg','image/png','image/webp'].includes(proofFile.type)||proofFile.size>5242880){$('payment-feedback').textContent='Choose a PNG, JPG or WebP image up to 5 MB.';return;}
  const ext=proofFile.type==='image/png'?'png':proofFile.type==='image/webp'?'webp':'jpg';
  const path=currentUser.id+'/'+lastBookingId+'/'+Date.now()+'.'+ext;
  const upload=await db.storage.from('payment-proofs').upload(path,proofFile,{upsert:false,contentType:proofFile.type});
  if(upload.error){$('payment-feedback').textContent='Could not upload proof image: '+upload.error.message;return;}
  proofPath=path;
 }
 const {error}=await db.from('payment_submissions').insert({booking_id:lastBookingId,user_id:currentUser.id,bank_account_id:bank.id,amount,currency,transfer_reference:$('payment-reference').value.trim(),proof_url:proofPath||$('payment-proof-url').value.trim()||null,status:'pending'});
 if(error){$('payment-feedback').textContent='Could not submit payment details: '+error.message;return;}
 $('payment-feedback').textContent='Transfer details submitted. Your payment is pending manual verification by VAYGO. Please do not submit again.';
 $('payment-proof-form').querySelector('button').disabled=true;await loadBookings();
});

const account=$('account');
document.querySelectorAll('a[href="#account"]').forEach(a=>a.addEventListener('click',e=>{e.preventDefault();account.showModal();}));
document.querySelector('.dialog-close').addEventListener('click',()=>account.close());
account.addEventListener('click',e=>{if(e.target===account)account.close();});
$('booking-dialog').querySelector('.booking-close').addEventListener('click',()=>$('booking-dialog').close());
$('booking-dialog').addEventListener('click',e=>{if(e.target===$('booking-dialog'))$('booking-dialog').close();});
$('account-switch').addEventListener('click',()=>{accountMode=accountMode==='signin'?'signup':'signin';$('account-title').textContent=accountMode==='signin'?'Sign in to VAYGO':'Create your VAYGO account';$('account-submit').textContent=accountMode==='signin'?'Sign in':'Create account';$('account-switch').textContent=accountMode==='signin'?'Create a new account':'I already have an account';$('account-password').autocomplete=accountMode==='signin'?'current-password':'new-password';$('account-password').minLength=accountMode==='signup'?8:0;});
async function loadBookings(){
 if(!db||!currentUser)return;
 const {data,error}=await db.from('bookings').select('id,booking_reference,status,payment_status,total,currency,travel_start,travel_end,created_at').eq('user_id',currentUser.id).order('created_at',{ascending:false}).limit(30);
 const target=$('booking-history'),modal=$('account-history');target.replaceChildren();modal.replaceChildren();
 if(error){target.append(el('p','form-note','Could not load booking history.'));return;}
 const paymentResult=await db.from('payment_submissions').select('booking_id,status,transfer_reference,submitted_at').eq('user_id',currentUser.id).order('submitted_at',{ascending:false});const paymentByBooking=new Map();(paymentResult.data||[]).forEach(p=>{if(!paymentByBooking.has(p.booking_id))paymentByBooking.set(p.booking_id,p);});
 if(!data?.length){target.append(el('p','form-note','No bookings yet. Explore VAYGO listings to plan your first journey.'));modal.append(el('p','form-note','No bookings yet.'));return;}
 data.forEach(b=>{const row=el('article','history-row'),left=el('div',''),ref=el('strong','',b.booking_reference),details=el('p','',((b.travel_start||'Date to be confirmed')+(b.travel_end?' – '+b.travel_end:''))+' · '+new Date(b.created_at).toLocaleDateString()),right=el('div','history-total'),amount=el('strong','',money(b.total,b.currency)),status=el('span','status-pill',b.status+' · '+b.payment_status);left.append(ref,details);const payment=paymentByBooking.get(b.id);if(payment)left.append(el('small','payment-history-note','Transfer: '+payment.status+(payment.transfer_reference?' · '+payment.transfer_reference:'')));right.append(amount,status);if(!['paid','refunded'].includes(b.payment_status)&&!['cancelled','completed','refunded'].includes(b.status)){const pay=el('button','search-button history-pay','Pay by transfer');pay.type='button';pay.addEventListener('click',()=>resumePayment(b));right.append(pay);}row.append(left,right);target.append(row);const modalCopy=row.cloneNode(true);const modalPay=modalCopy.querySelector('.history-pay');if(modalPay)modalPay.remove();modal.append(modalCopy);});
}
$('account-form').addEventListener('submit',async e=>{
 e.preventDefault();if(!db){$('account-feedback').textContent='Account service is unavailable. Please contact VAYGO.';return;}
 const email=$('account-email').value.trim(),password=$('account-password').value;if(accountMode==='signup'&&password.length<8){$('account-feedback').textContent='Use at least 8 characters for a new password.';return;}$('account-feedback').textContent='Please wait…';
 const result=accountMode==='signup'?await db.auth.signUp({email,password,options:{data:{full_name:''}}}):await db.auth.signInWithPassword({email,password});
 if(result.error){$('account-feedback').textContent=result.error.message;return;}
 if(accountMode==='signup'&&!result.data.session){$('account-feedback').textContent='Account created. Check your email to confirm, then sign in.';return;}
 currentUser=result.data.user;syncMemberHeader();$('account-feedback').textContent='Signed in as '+(currentUser.email||'VAYGO member');await loadBookings();
 if(accountMode==='signin')setTimeout(()=>account.close(),700);
});
async function loadProfile(){
 if(!db||!currentUser)return;
 const {data,error}=await db.from('profiles').select('full_name,phone,preferred_language,preferred_currency,avatar_url').eq('id',currentUser.id).maybeSingle();
 if(error){$('profile-feedback').textContent='Profile details could not be loaded: '+error.message;return;}
 if(data){$('profile-name').value=data.full_name||currentUser.user_metadata?.full_name||'';$('profile-phone').value=data.phone||currentUser.user_metadata?.phone||'';$('profile-language').value=data.preferred_language||'en';$('profile-currency').value=data.preferred_currency||'USD';$('profile-avatar-preview').src=data.avatar_url||'';$('profile-avatar-preview').hidden=!data.avatar_url;}
}
$('member-profile').addEventListener('click',()=>{account.showModal();$('profile-panel').hidden=false;$('account-history').hidden=true;$('account-switch').hidden=true;});
$('profile-form').addEventListener('submit',async e=>{
 e.preventDefault();if(!db||!currentUser)return;
 const full_name=$('profile-name').value.trim(),phone=$('profile-phone').value.trim()||null,preferred_language=$('profile-language').value,preferred_currency=$('profile-currency').value;
 let avatarUrl=null;
 const avatarFile=$('profile-avatar-file').files?.[0];
 if(avatarFile){
  if(!['image/png','image/jpeg','image/webp'].includes(avatarFile.type)||avatarFile.size>5*1024*1024){$('profile-feedback').textContent='Choose JPG, PNG or WebP up to 5 MB.';return;}
  const ext=avatarFile.type==='image/jpeg'?'jpg':avatarFile.type.split('/')[1],path=currentUser.id+'/profile-'+crypto.randomUUID()+'.'+ext;
  const up=await db.storage.from('vaygo-media').upload(path,avatarFile,{upsert:false,contentType:avatarFile.type});
  if(up.error){$('profile-feedback').textContent='Photo upload failed: '+up.error.message;return;}
  avatarUrl=db.storage.from('vaygo-media').getPublicUrl(path).data.publicUrl;
 }else{
  const {data}=await db.from('profiles').select('avatar_url').eq('id',currentUser.id).maybeSingle();avatarUrl=data?.avatar_url||null;
  if($('profile-avatar-remove').dataset.remove==='true')avatarUrl=null;
 }

 $('profile-feedback').textContent='Saving profile…';
 const auth=await db.auth.updateUser({data:{full_name,phone}});
 if(auth.error){$('profile-feedback').textContent='Could not update account: '+auth.error.message;return;}
 const {error}=await db.from('profiles').update({full_name,phone,preferred_language,preferred_currency,avatar_url:avatarUrl}).eq('id',currentUser.id);
 if(error){$('profile-feedback').textContent='Account updated, but profile preferences could not be saved: '+error.message;return;}
 currentUser=auth.data.user;syncMemberHeader();$('profile-feedback').textContent='Profile saved successfully.';
});
$('profile-avatar-file').addEventListener('change',()=>{const f=$('profile-avatar-file').files?.[0];if(!f)return;if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>5*1024*1024){$('profile-avatar-file').value='';$('profile-feedback').textContent='Choose JPG, PNG or WebP up to 5 MB.';return;}$('profile-avatar-preview').src=URL.createObjectURL(f);$('profile-avatar-preview').hidden=false;$('profile-avatar-remove').dataset.remove='false';});
$('profile-avatar-remove').addEventListener('click',()=>{$('profile-avatar-file').value='';$('profile-avatar-preview').removeAttribute('src');$('profile-avatar-preview').hidden=true;$('profile-avatar-remove').dataset.remove='true';});
function syncMemberHeader(){
 const signed=!!currentUser;
 document.querySelectorAll('.header-actions a[href="#account"]').forEach(x=>x.hidden=signed);
 $('member-label').hidden=!signed;$('member-profile').hidden=!signed;$('member-signout').hidden=!signed;
 $('member-label').textContent=signed?(currentUser.email||'VAYGO member'):'';
 $('profile-panel').hidden=!signed;$('account-switch').hidden=signed;
 if(signed){$('profile-name').value=currentUser.user_metadata?.full_name||'';$('profile-phone').value=currentUser.user_metadata?.phone||'';loadProfile();}
}
$('member-signout').addEventListener('click',async()=>{
 if(!db)return;
 const {error}=await db.auth.signOut();
 if(error){$('search-feedback').textContent='Could not sign out: '+error.message;return;}
 currentUser=null;syncMemberHeader();
 $('booking-history').replaceChildren(el('p','form-note','Sign in to view your VAYGO booking history.'));
});
if(db){
 applyHomepageContent();
loadDestinationCards();
 db.auth.getSession().then(({data})=>{currentUser=data.session?.user||null;syncMemberHeader();if(currentUser)loadBookings();});
 db.auth.onAuthStateChange((_event,session)=>{currentUser=session?.user||null;syncMemberHeader();if(currentUser)loadBookings();});
}else syncMemberHeader();
document.querySelector('.menu-toggle').addEventListener('click',()=>{const nav=document.querySelector('.desktop-nav'),btn=document.querySelector('.menu-toggle'),expanded=btn.getAttribute('aria-expanded')==='true';btn.setAttribute('aria-expanded',String(!expanded));nav.style.display=expanded?'':'flex';if(!expanded)Object.assign(nav.style,{position:'absolute',top:'66px',left:'0',right:'0',padding:'18px 24px',background:'#fff',flexDirection:'column',zIndex:'5'});});
})();
