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
    const form=document.querySelector(item.form),email=document.querySelector(item.email),status=document.querySelector(item.status);
    if(!form||!email||!status)continue;
    const button=document.createElement('button');
    button.type='button';
    button.textContent='Forgot password?';
    button.style.cssText='display:block;margin:12px 0 0;padding:0;border:0;background:transparent;color:#2877d4;text-decoration:underline;font:inherit;font-size:14px;cursor:pointer';
    if(item.switcher){
      const switcher=document.querySelector(item.switcher);
      button.hidden=!!(switcher&&switcher.textContent.includes('I already have an account'));
      switcher?.addEventListener('click',()=>{button.hidden=switcher.textContent.includes('I already have an account');});
    }
    button.addEventListener('click',async()=>{
      const address=email.value.trim();
      if(!address){status.textContent='Enter your registered email address first.';email.focus();return;}
      if(!email.checkValidity()){email.reportValidity();return;}
      button.disabled=true;status.textContent='Sending password reset link…';
      try{
        const redirectTo=new URL('reset-password.html',window.location.href).href;
        const {error}=await db.auth.resetPasswordForEmail(address,{redirectTo});
        status.textContent=error?'Could not send reset email: '+error.message:'If this email belongs to a VAYGO account, a password reset link has been sent. Please check your inbox and spam folder.';
      }catch(error){status.textContent='Could not send reset email. Please try again.';}
      finally{button.disabled=false;}
    });
    form.insertAdjacentElement('afterend',button);
  }
})();