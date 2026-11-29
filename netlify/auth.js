import { getUser,login,logout,acceptInvite,recoverPassword,requestPasswordRecovery } from '@netlify/identity';

const shell=document.querySelector('#auth');
const area=shell.querySelector('.auth-content');
const app=document.querySelector('.app');
const modes={
  signIn:{heading:'Sign In to Team HUB',help:'Use your work email and Team HUB password.',action:'Sign In'},
  invite:{heading:'Set Your Password',help:'Create a password with at least 12 characters.',action:'Set Password'},
  recover:{heading:'Reset Your Password',help:'Choose a new password with at least 12 characters.',action:'Reset Password'},
  forgot:{heading:'Set Up or Reset Your Password',help:'Enter your work email to request a password link.',action:'Send Password Link'}
};
let token='';
function show(mode) {
  const {heading,help,action}=modes[mode];
  const email=mode==='signIn' || mode==='forgot';
  const password=mode!=='forgot';
  const newPassword=mode==='invite' || mode==='recover';
  area.innerHTML='<section class="auth-card"><h1>'+heading+'</h1><p class="auth-help">'+help+'</p><form>'+
    (email?'<label class="field"><span>Work Email</span><input name="email" type="email" autocomplete="username" maxlength="254" required></label>':'')+
    (password?'<label class="field"><span>Password</span><input name="password" type="password" maxlength="128" '+
      (newPassword?'autocomplete="new-password" minlength="12"':'autocomplete="current-password"')+' required></label>':'')+
    '<button class="button primary" type="submit">'+action+'</button></form>'+
    '<button class="button auth-secondary" type="button">'+(mode==='signIn'?'Set Up or Reset Password':'Back to Sign In')+'</button>'+
    '<p role="status"></p></section>';
  const form=area.querySelector('form');
  const feedback=area.querySelector('[role=status]');
  area.querySelector('.auth-secondary').addEventListener('click',()=>{
    if (mode!=='signIn') token='';
    show(mode==='signIn'?'forgot':'signIn');
  });
  form.addEventListener('submit',async event=>{
    event.preventDefault();
    const fields=new FormData(form);
    const submit=form.querySelector('[type=submit]');
    submit.disabled=true;
    feedback.textContent='';
    try {
      if (mode==='signIn') await login(fields.get('email'),fields.get('password'));
      if (mode==='invite') await acceptInvite(token,fields.get('password'));
      if (mode==='recover') await recoverPassword(token,fields.get('password'));
      if (mode==='forgot') {
        await requestPasswordRecovery(fields.get('email')).catch(()=>{});
        feedback.textContent='If this email has an enabled account, a password link will be sent.';
      } else {
        form.reset();
        location.replace('/');
      }
    } catch {
      feedback.textContent=mode==='signIn'
        ? 'Sign-in failed. Check your work email and password or use the reset link.'
        : 'This link could not be used. Request a new link or contact your administrator.';
    } finally {
      submit.disabled=false;
    }
  });
}

async function start() {
  const hash=new URLSearchParams(location.hash.slice(1));
  for (const [param,mode] of [['invite_token','invite'],['recovery_token','recover']]) {
    if (!hash.has(param)) continue;
    token=hash.get(param);
    history.replaceState(null,'',location.pathname);
    return show(mode);
  }
  const forceSignIn=new URLSearchParams(location.search).has('signin');
  if (forceSignIn || !(await getUser())) return show('signIn');
  const signOut=document.createElement('button');
  signOut.type='button';
  signOut.className='button small netlify-signout';
  signOut.textContent='Sign Out';
  document.querySelector('.sidebar-footer').before(signOut);
  signOut.addEventListener('click',async()=>{
    await logout().catch(()=>{});
    location.replace('/?signin=1');
  });
  app.hidden=false;
  shell.hidden=true;
  await import('/app.js');
}
start().catch(()=>{
  app.hidden=true;
  shell.hidden=false;
  show('signIn');
});
