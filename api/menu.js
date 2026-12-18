import { put, list } from '@vercel/blob';
import crypto from 'node:crypto';
const AL=["Gluten","Süt","Yumurta","Yer fıstığı","Kabuklu yemiş","Soya","Balık","Kabuklu deniz","Kereviz","Hardal","Susam","Sülfit","Acı bakla","Yumuşakça"];
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const cl=(s,n=300)=>String(s||'').slice(0,n);
const tr=s=>s.toLowerCase().replace(/ç/g,'c').replace(/ğ/g,'g').replace(/ı/g,'i').replace(/ö/g,'o').replace(/ş/g,'s').replace(/ü/g,'u').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const path=s=>`menus/${s}.json`;
async function load(slug){
  const {blobs}=await list({prefix:path(slug)});
  const b=blobs.find(x=>x.pathname===path(slug));
  return b?(await fetch(b.url+'?t='+Date.now())).json():null;
}
const save=(slug,m)=>put(path(slug),JSON.stringify(m),{access:'public',addRandomSuffix:false,allowOverwrite:true,contentType:'application/json',cacheControlMaxAge:30});
function items(a){return (Array.isArray(a)?a:[]).slice(0,200).map(x=>({n:cl(x.n,80),p:cl(x.p,12),k:cl(x.k,8),i:cl(x.i,400),a:(Array.isArray(x.a)?x.a:[]).filter(v=>AL.includes(v))})).filter(x=>x.n);}
export default async function handler(req,res){
  try{
    if(req.method==='GET'){
      const slug=tr(String(req.query.slug||''));
      const m=slug&&await load(slug);
      if(!m) return res.status(404).json({error:'Menü bulunamadı'});
      const {tokenHash,...pub}=m; return res.status(200).json(pub);
    }
    const b=typeof req.body==='string'?JSON.parse(req.body):(req.body||{});
    const biz=cl(b.biz,60)||'Menü', list_=items(b.items);
    if(!list_.length) return res.status(400).json({error:'En az bir ürün ekleyin'});
    if(req.method==='POST'){
      const slug=(tr(biz)||'menu')+'-'+crypto.randomBytes(2).toString('hex');
      const token=crypto.randomBytes(16).toString('hex');
      await save(slug,{biz,items:list_,tokenHash:sha(token),updated:Date.now()});
      return res.status(200).json({slug,token});
    }
    if(req.method==='PUT'){
      const slug=tr(String(b.slug||'')), old=slug&&await load(slug);
      if(!old||old.tokenHash!==sha(String(b.token||''))) return res.status(403).json({error:'Yetkisiz'});
      await save(slug,{biz,items:list_,tokenHash:old.tokenHash,updated:Date.now()});
      return res.status(200).json({slug});
    }
    res.status(405).end();
  }catch(e){res.status(500).json({error:'Sunucu hatası'})}
}
