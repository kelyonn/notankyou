// Obvious rude words, kept scrambled (rot13) so nobody has to read them here. It will never catch everything:
// closing the issue is what really takes a tank out.
const un = s => s.replace(/[a-z]/g, c => String.fromCharCode(((c.charCodeAt(0) - 84) % 26) + 97));
const ANYWHERE = 'shpx,fuvg,ovgpu,avttre,avttn,snttbg,juber,chffl,qvpxurnq,nffubyr,onfgneq,jnaxre,cbea,uvgyre,puvax,ergneq,encvfg,znqnepubq,oruapubq,oubfqvxr,puhgvln,puhgvl,tnaqh,enaqv,orurapubq'.split(',').map(un);
const ALONE = 'phag,phagf,nff,phz,qvpx,pbpx,gvg,gvgf,gjng,sht,snt,encr,frk,xxx,anmv,fchax,cvff,oupq,ynhqn,ybqn,yhaq,puhg,znny,qlxr,fcvp,xvxr,cnxv,genaal'.split(',').map(un);
export function rude(s) {
  const t = String(s).normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[013457@$!]/g, c => ({ 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' })[c]), all = t.replace(/[^a-z]/g, ''), thin = all.replace(/(.)\1+/g, '$1');
  return ANYWHERE.some(w => all.includes(w) || thin.includes(w.replace(/(.)\1+/g, '$1'))) || t.split(/[^a-z]+/).some(w => ALONE.includes(w)) || ALONE.includes(all);
}
