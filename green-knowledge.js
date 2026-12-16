(() => {
  "use strict";
  const SUPABASE_URL=window.ECO_STEPS_CONFIG?.supabaseUrl||(window.ECO_STEPS_CONFIG?.context==="production"?"":"https://yfufehjnyonldcrwoakv.supabase.co");
  const SUPABASE_ANON_KEY=window.ECO_STEPS_CONFIG?.supabaseAnonKey||(window.ECO_STEPS_CONFIG?.context==="production"?"":"sb_publishable_EDb4NBzdL_RCWNYCstpwXQ_QXuXAo7N");
  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  document.addEventListener("DOMContentLoaded", () => {
    const notice = document.createElement("div");
    notice.textContent = "การตั้งค่าฐานข้อมูล Production ยังไม่ครบ กรุณาตั้งค่า SUPABASE_URL และ SUPABASE_ANON_KEY ใน Netlify ก่อนใช้งาน";
    notice.style.cssText = "position:fixed;inset:12px 12px auto;z-index:99999;padding:16px 18px;background:#fff4e5;color:#754500;border:1px solid #e7c98d;border-radius:12px;font:600 14px/1.5 sans-serif;box-shadow:0 8px 24px #0002";
    document.body.appendChild(notice);
  });
  throw new Error("ECO-STEPS: Production Supabase environment variables are missing.");
}
const client=window.supabase.createClient(SUPABASE_URL,SUPABASE_ANON_KEY);
  const $=id=>document.getElementById(id);
  let articles=[];
  const esc=value=>String(value||"").replace(/[&<>"']/g,ch=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
  function formatDate(value){if(!value)return "วันที่ไม่ระบุ";const date=new Date(value);return Number.isNaN(date.getTime())?"วันที่ไม่ระบุ":date.toLocaleDateString("th-TH",{day:"numeric",month:"short",year:"numeric"});}
  function renderNews(){
    const query=($("knowledgeSearch")?.value||"").trim().toLocaleLowerCase("th");
    const filtered=articles.filter(a=>(a.title+" "+a.source+" "+a.description).toLocaleLowerCase("th").includes(query));
    const grid=$("knowledgeGrid");if(!grid)return;
    if(!filtered.length){grid.innerHTML='<div class="knowledge-empty">ไม่พบข่าวที่ตรงกับคำค้นหา</div>';return;}
    grid.innerHTML=filtered.map(a=>'<article class="knowledge-card"><span class="knowledge-card__source">'+esc(a.source)+'</span><h3>'+esc(a.title)+'</h3><p class="knowledge-card__description">'+esc(a.description||"อ่านรายละเอียดเพิ่มเติมจากสำนักข่าวต้นทาง")+'</p><div class="knowledge-card__footer"><span>'+formatDate(a.published)+'</span><a class="knowledge-card__link" href="'+esc(a.link)+'" target="_blank" rel="noopener noreferrer">อ่านข่าวต้นฉบับ ↗</a></div></article>').join("");
  }
  async function loadNews(){
    const category=$("knowledgeCategory")?.value||"สิ่งแวดล้อม";
    $("knowledgeGrid").innerHTML='<div class="knowledge-empty">กำลังโหลดข่าวล่าสุด...</div>';
    $("knowledgeUpdated").textContent="กำลังอัปเดต";
    try{
      const response=await fetch("/.netlify/functions/green-news?category="+encodeURIComponent(category));
      if(!response.ok)throw new Error("โหลดข่าวไม่สำเร็จ");
      const data=await response.json();articles=data.items||[];
      $("knowledgeUpdated").textContent="อัปเดต "+new Date().toLocaleString("th-TH",{dateStyle:"medium",timeStyle:"short"});
      renderNews();
    }catch(error){
      console.error(error);articles=[];
      $("knowledgeGrid").innerHTML='<div class="knowledge-empty">ขณะนี้โหลดข่าวไม่ได้ กรุณาลองใหม่อีกครั้งภายหลัง</div>';
      $("knowledgeUpdated").textContent="ยังไม่สามารถอัปเดตข่าวได้";
    }
  }
  function init(){
    document.querySelectorAll('[data-nav="knowledge"]').forEach(button=>button.addEventListener("click",()=>loadNews()));
    $("knowledgeCategory")?.addEventListener("change",loadNews);
    $("knowledgeSearch")?.addEventListener("input",renderNews);
    const form=$("contactAdminForm");
    async function syncContactIdentity(){
      const nameField=$("contactName"),emailField=$("contactEmail"),status=$("contactFormStatus");
      if(!nameField||!emailField)return;
      nameField.readOnly=true;emailField.readOnly=true;
      try{
        const {data:{user},error}=await client.auth.getUser();
        if(error||!user||user.is_anonymous){nameField.value="";emailField.value="";if(status)status.textContent="กรุณาเข้าสู่ระบบเพื่อใช้แบบฟอร์มติดต่อ";return;}
        const {data:profile}=await client.from("profiles").select("full_name").eq("id",user.id).maybeSingle();
        nameField.value=profile?.full_name||user.user_metadata?.full_name||"";
        emailField.value=user.email||"";
        if(status)status.textContent="";
      }catch(error){console.error("โหลดข้อมูลบัญชีสำหรับแบบฟอร์มไม่สำเร็จ",error);}
    }
    syncContactIdentity();
    client.auth.onAuthStateChange(()=>{setTimeout(syncContactIdentity,0);});
    form?.addEventListener("submit",async event=>{
      event.preventDefault();
      const status=$("contactFormStatus"),button=$("contactSubmitBtn");
      status.textContent="กำลังส่งข้อความ...";button.disabled=true;
      try{
        const {data:{user},error:userError}=await client.auth.getUser();
        if(userError||!user||user.is_anonymous)throw new Error("กรุณาเข้าสู่ระบบก่อนส่งข้อความ");
        const {data:profile}=await client.from("profiles").select("full_name").eq("id",user.id).maybeSingle();
        const payload={user_id:user.id,name:profile?.full_name||user.user_metadata?.full_name||"",email:user.email||"",subject:$("contactSubject").value,message:$("contactMessage").value.trim()};
        if(!payload.name||!payload.email)throw new Error("ไม่พบชื่อหรืออีเมลในบัญชี กรุณาตรวจสอบโปรไฟล์");
        const {error}=await client.from("contact_messages").insert(payload);
        if(error)throw error;
        $("contactSubject").value="";$("contactMessage").value="";
        status.textContent="ส่งข้อความเรียบร้อยแล้ว ขอบคุณที่ติดต่อ ECO-STEPS 💚";
      }catch(error){console.error(error);status.textContent=error.message==="Failed to fetch"?"เชื่อมต่อไม่สำเร็จ กรุณาลองใหม่":(error.message||"ส่งข้อความไม่สำเร็จ");}
      finally{button.disabled=false;}
    });
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
