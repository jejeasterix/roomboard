const fs=require('fs');
const UA='oi89-etude/1.0';
const list={
 table:'Würfel, gemischt -- 2021 -- 5577.jpg',
 portrait:'Laughing woman.jpg',
 pied:'Full-length portrait of a man, standing, facing front LCCN2005692477.jpg',
 cheveux:'Pretty woman with long hair.jpg',
 animal:'Black and white cat sitting on lawn.jpg',
 plante:'Agave attenuata Pot 2250px.jpg',
 papier:"John Cotton's Notebook - file 05 - page 02.tif",
 tableau:'Hackathon schedule.jpg',
 verre:'Belu Bottled Mineral Water.jpg',
 jouet:'Toddler Toy Floor Riga (Unsplash).jpg',
 fruit:'Apples in dish with sliced orange on wooden table in nature.jpg',
 main:'Black smartphone in hand (Unsplash).jpg'};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const credits=[];
 for(const [k,t] of Object.entries(list)){
  const u='https://commons.wikimedia.org/w/api.php?format=json&action=query&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=2000&titles='+encodeURIComponent('File:'+t);
  let r;for(let a=0;a<5;a++){const x=await fetch(u,{headers:{'User-Agent':UA}});const s=await x.text();try{r=JSON.parse(s);break}catch{await sleep(15000)}}
  const p=Object.values(r.query.pages)[0];const i=p.imageinfo[0];const m=i.extmetadata;
  const strip=s=>(s||'').replace(/<[^>]+>/g,'').replace(/\s+/g,' ').trim();
  credits.push({k,title:t,author:strip(m.Artist?.value).slice(0,80),lic:m.LicenseShortName?.value,url:i.descriptionurl,w:i.thumbwidth,h:i.thumbheight});
  let ok=false;for(let a=0;a<5&&!ok;a++){const x=await fetch(i.thumburl,{headers:{'User-Agent':UA}});if(x.ok){fs.writeFileSync('../../images/'+k+'.jpg',Buffer.from(await x.arrayBuffer()));ok=true}else await sleep(15000)}
  console.log(k,ok,i.thumburl.slice(-40));
  await sleep(4000);
 }
 fs.writeFileSync('../credits.json',JSON.stringify(credits,null,1));
})();
