// Netlify Function: server-side proxy for Google News RSS (avoids browser CORS).
const FEEDS = {
  "สิ่งแวดล้อม": "สิ่งแวดล้อม OR environmental news",
  "ขยะและรีไซเคิล": "ขยะ OR รีไซเคิล OR recycling",
  "ภาวะโลกร้อน": "ภาวะโลกร้อน OR climate change",
  "พลังงานสะอาด": "พลังงานสะอาด OR renewable energy",
  "ความหลากหลายทางชีวภาพ": "ความหลากหลายทางชีวภาพ OR biodiversity"
};
function decode(value="") {
  return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,"$1")
    .replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">")
    .replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n)));
}
function tag(xml,name){const m=xml.match(new RegExp("<"+name+"(?:\\s[^>]*)?>([\\s\\S]*?)</"+name+">","i"));return m?decode(m[1]).trim():"";}
exports.handler = async (event) => {
  const category = event.queryStringParameters?.category || "สิ่งแวดล้อม";
  const query = FEEDS[category] || FEEDS["สิ่งแวดล้อม"];
  const url = "https://news.google.com/rss/search?q="+encodeURIComponent(query)+"&hl=th&gl=TH&ceid=TH:th";
  try {
    const response = await fetch(url,{headers:{"User-Agent":"ECO-STEPS-GreenKnowledge/1.0"}});
    if(!response.ok) throw new Error("Google News ตอบกลับ "+response.status);
    const xml=await response.text();
    const items=[...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].slice(0,24).map(([_,item])=>{
      const title=tag(item,"title"), link=tag(item,"link"), description=tag(item,"description");
      const source=tag(item,"source")||"Google News", published=tag(item,"pubDate");
      return {title,link,description:description.replace(/<[^>]*>/g," ").replace(/\s+/g," ").slice(0,360),source,published};
    }).filter(x=>x.title&&x.link);
    return {statusCode:200,headers:{"Content-Type":"application/json; charset=utf-8","Cache-Control":"public, max-age=900","Access-Control-Allow-Origin":"*"},body:JSON.stringify({category,items})};
  } catch(error) {
    return {statusCode:502,headers:{"Content-Type":"application/json; charset=utf-8","Access-Control-Allow-Origin":"*"},body:JSON.stringify({error:"ไม่สามารถโหลดข่าวได้ในขณะนี้",details:error.message})};
  }
};
