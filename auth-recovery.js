(()=>{
  const cfg=window.VAYGO_SUPABASE_CONFIG||{};
  const db=window.supabase?.createClient(cfg.url,cfg.anonKey);
  if(!db)return;
  const pages=[
    {form:'#account-form',email:'#account-email',status:'#account-feedback',switcher:'#account-switch'},
    {form:'#admin-login',email:'#admin-email',status:'#login-message'},
    {form:'#login-form',email:'#login-email',status:'#login-error'},
    {form:'#login-form',email:'#email',status:'#login-msg'},
    {form:'#login-form',email:'#email',status:'#message'},
    {form:'#login-form',email:'#email',status:'#login-message'}
  ];
  for(const item of pages){
    const form=document.querySelector(item.form),sourceEmail=document.querySelector(item.email),status=document.querySelector(item.status);
    if(!form||!sourceEmail||!status)continue;
    if(form.dataset.recoveryReady==='true')continue;
    form.dataset.recoveryReady='true';
    const button=document.createElement('button');
    button.type='button';button.textContent='Forgot password?';
    button.style.cssText='display:block;margin:12px 0 0;padding:0;border:0;background:transparent;color:#2877d4;text-decoration:underline;font:inherit;font-size:14px;cursor:pointer';
    const panel=document.createElement('section');
    panel.hidden=true;
    panel.setAttribute('aria-label','Password recovery');
    panel.style.cssText='margin-top:14px;padding:14px;border:1px solid #d9e3ef;border-radius:10px;background:#f5f8fc';
    const heading=document.createElement('strong');heading.textContent='Reset your password';
    const help=document.createElement('p');help.textContent='Enter the email address linked to your VAYGO account. We will send you a secure reset link.';help.style.cssText='font-size:13px;line-height:1.5;margin:8px 0;color:#66758a';
    const label=document.createElement('label');label.textContent='EMAIL ADDRESS';label.style.cssText='display:block;font-size:12px;font-weight:700;margin:8px 0 5px';
    const input=document.createElement('input');input.type='email';input.required=true;input.autocomplete='email';input.placeholder='you@example.com';input.value=sourceEmail.value||'';input.style.cssText='display:block;width:100%;box-sizing:border-box;padding:12px;border:1px solid #ccd7e5;border-radius:8px;font:inherit;background:white';
    const send=document.createElement('button');send.type='button';send.textContent='Send reset link';send.style.cssText='display:block;width:100%;margin-top:10px;padding:12px;border:0;border-radius:8px;background:#101f3a;color:white;font:inherit;font-weight:700;cursor:pointer';
    const back=document.createElement('button');back.type='button';back.textContent='Back to sign in';back.style.cssText='display:block;margin:10px auto 0;padding:4px;border:0;background:transparent;color:#2877d4;font:inherit;cursor:pointer';
    const feedback=document.createElement('p');feedback.setAttribute('role','status');feedback.setAttribute('aria-live','polite');feedback.style.cssText='font-size:13px;line-height:1.5;margin:9px 0 0;overflow-wrap:anywhere';
    label.append(input);panel.append(heading,help,label,send,back,feedback);
    form.insertAdjacentElement('afterend',button);button.insertAdjacentElement('afterend',panel);
    const switcher=item.switcher?document.querySelector(item.switcher):null;
    if(switcher){button.hidden=!!switcher.textContent.includes('I already have an account');switcher.addEventListener('click',()=>{button.hidden=switcher.textContent.includes('I already have an account');panel.hidden=true;form.hidden=false;});}
    button.addEventListener('click',()=>{form.hidden=true;button.hidden=true;panel.hidden=false;input.value=sourceEmail.value.trim();feedback.textContent='';input.focus();});
    back.addEventListener('click',()=>{panel.hidden=true;form.hidden=false;button.hidden=false;status.textContent='';});
    send.addEventListener('click',async()=>{
      const address=input.value.trim();
      if(!address){feedback.textContent='Please enter your registered email address.';input.focus();return;}
      if(!input.checkValidity()){input.reportValidity();return;}
      send.disabled=true;send.textContent='Sending…';feedback.textContent='Sending password reset link…';
      try{
        const redirectTo=new URL('reset-password.html',window.location.href).href;
        const {error}=await db.auth.resetPasswordForEmail(address,{redirectTo});
        feedback.textContent=error?'Could not send reset email: '+error.message:'If this email belongs to a VAYGO account, a reset link has been sent. Please check your inbox and spam folder.';
      }catch(error){feedback.textContent='Could not send reset email. Please try again.';}
      finally{send.disabled=false;send.textContent='Send reset link';}
    });
  }
})();
