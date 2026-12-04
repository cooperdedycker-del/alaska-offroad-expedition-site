/** Read-only verification. Run after installing and after editing prices. */
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const root=path.resolve(__dirname,'..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
(async()=>{
  const c=await import(pathToFileURL(path.join(root,'src/data/addOnCatalog.js')).href);
  const x=await import(pathToFileURL(path.join(root,'src/data/experiences.js')).href);
  const items=c.MASTER_ADD_ONS,partners=items.filter(i=>i.kind!=='photography'),photos=items.filter(i=>i.kind==='photography');
  if(!Array.isArray(items)||items.length<1)throw Error('Master catalog empty');
  const ids=new Set();
  for(const item of items){
    if(!item.id||!item.name)throw Error(`Missing id/name in catalog entry`);
    if(ids.has(item.id))throw Error(`Duplicate catalog ID ${item.id}`);
    ids.add(item.id);
    if(item.kind==='photography'){
      if(Number(item.publishedBasePrice)>0)throw Error(`Do not set an automatic photography price for ${item.id}; Donna has not confirmed rates.`);
      continue;
    }
    if(Number(item.publishedBasePrice)>0 && !['perPerson','perVehicle','perCharter','perNight'].includes(item.publishedPriceUnit))
      throw Error(`Set a valid publishedPriceUnit for ${item.id}`);
    const actual=x.experiences.find(e=>e.id===item.id);
    if(!actual)throw Error(`Not connected to experiences.js: ${item.id}`);
    if(actual.active!==item.active||actual.publishedBasePrice!==item.publishedBasePrice)throw Error(`Value mismatch: ${item.id}`);
  }
  const home=read('src/HomepageExperienceCatalog.jsx'),plan=read('src/pages/PlanYourTrip.jsx'),api=read('api/create-checkout-session.js'),donnaPage=read('src/components/ElopementPackages.jsx');
  if(!home.includes('photographyAddOns.map(')||!home.includes('item.active !== false')) throw Error('Homepage not fully connected');
  if(!donnaPage.includes('pkg.image')) throw Error('Donna page image source is not connected');
  if(!plan.includes('setSelectedPhotographyId')||!plan.includes('Boolean(selectedPhotographyId)')||!plan.includes('Photography / elopement:')||!plan.includes('if (experience.active === false || experience.tripBuilder === false)'))throw Error('Trip Builder quote connection missing');
  if(!api.includes('if (ex.active === false || ex.tripBuilder === false || ex.bookingMode === "quoteOnly")'))throw Error('Checkout active-status check missing');
  console.log(`PASS: ${partners.length} partner listings + ${photos.length} Donna photography packages`);
  console.log('PASS: master price/visibility values match website catalog');
  console.log('PASS: homepage, Multi-Day Trip Builder, quote, and checkout guards connected');
  console.log('This checks source integration; it does not simulate live Stripe payments or Google Calendar availability.');
})().catch(e=>{console.error('FAILED — '+e.message);process.exitCode=1});
