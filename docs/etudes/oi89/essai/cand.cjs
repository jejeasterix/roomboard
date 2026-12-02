const UA='oi89-etude/1.0';
const cases={
 table:'tabletop object product photo',
 portrait:'portrait woman face smiling',
 pied:'full body standing person',
 cheveux:'woman long hair loose portrait',
 animal:'cat sitting',
 plante:'potted plant',
 papier:'hand drawn diagram on paper photograph',
 tableau:'whiteboard writing',
 verre:'glass bottle transparent',
 jouet:'toy on cluttered background',
 fruit:'apple on wooden table',
 main:'hand holding object'
};
const only=process.argv[2];
(async()=>{
 for(const [k,q] of Object.entries(cases)){
  if(only&&k!==only)continue;
  const u='https://commons.wikimedia.org/w/api.php?format=json&action=query&generator=search&gsrnamespace=6&gsrlimit=25&gsrsearch='+encodeURIComponent('filetype:bitmap '+(process.argv[3]||q)+'')+'&prop=imageinfo&iiprop=url|size|extmetadata&iiurlwidth=2000';
  const r=await (await fetch(u,{headers:{'User-Agent':UA}})).json();
  const pages=Object.values(r.query?.pages||{});
  console.log('##',k,pages.length);
  for(const p of pages){const i=p.imageinfo[0];const m=i.extmetadata;
   if(i.width<2000||i.width>8000)continue;
   console.log(p.title,'|',i.width+'x'+i.height,'|',m.LicenseShortName?.value,'|',(m.Artist?.value||'').replace(/<[^>]+>/g,'').slice(0,40));}
 }
})();
