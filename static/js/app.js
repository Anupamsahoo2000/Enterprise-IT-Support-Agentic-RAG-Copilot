const chat = document.getElementById('chat');
const form = document.getElementById('chatForm');
const question = document.getElementById('question');
const trace = document.getElementById('trace');
const sourceUsed = document.getElementById('sourceUsed');

function escapeHtml(s=''){return s.replace(/[&<>'"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;',"'":'&#39;','"':'&quot;'}[c]));}
function formatInline(s=''){
  const codeTokens=[];
  let out=escapeHtml(s).replace(/`([^`\n]+)`/g,(_,c)=>{
    codeTokens.push(`<code>${c}</code>`);
    return `\u0000CODE${codeTokens.length-1}\u0000`;
  });
  out=out.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g,'<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');
  out=out.replace(/\*\*\*([^*\n]+)\*\*\*/g,'<strong><em>$1</em></strong>');
  out=out.replace(/\*\*([^*\n]+)\*\*/g,'<strong>$1</strong>');
  out=out.replace(/__([^_\n]+)__/g,'<strong>$1</strong>');
  out=out.replace(/(^|[^\w*])\*([^*\n]+)\*(?!\w)/g,'$1<em>$2</em>');
  return out.replace(/\u0000CODE(\d+)\u0000/g,(_,i)=>codeTokens[Number(i)]);
}
function renderMarkdown(md=''){
  const lines=md.replace(/\r\n?/g,'\n').split('\n');
  const html=[];
  let i=0;
  const isBlockStart=l=>/^(```|#{1,4}\s+|>\s?|(\*{3,}|-{3,}|_{3,})\s*$|\s*\d+\.\s+|\s*[-*+]\s+)/.test(l);
  while(i<lines.length){
    const line=lines[i];
    if(!line.trim()){i++; continue;}
    if(line.trim().startsWith('```')){
      const code=[]; i++;
      while(i<lines.length && !lines[i].trim().startsWith('```')){code.push(lines[i]); i++;}
      if(i<lines.length) i++;
      html.push(`<pre><code>${escapeHtml(code.join('\n'))}</code></pre>`);
      continue;
    }
    const hMatch=line.match(/^(#{1,4})\s+(.*)$/);
    if(hMatch){
      const level=Math.min(hMatch[1].length+1,4);
      html.push(`<h${level}>${formatInline(hMatch[2])}</h${level}>`);
      i++; continue;
    }
    if(/^(\*{3,}|-{3,}|_{3,})\s*$/.test(line)){
      html.push('<hr>'); i++; continue;
    }
    if(/^>\s?/.test(line)){
      const quote=[];
      while(i<lines.length && /^>\s?/.test(lines[i])){quote.push(lines[i].replace(/^>\s?/,'')); i++;}
      html.push(`<blockquote>${quote.map(formatInline).join('<br>')}</blockquote>`);
      continue;
    }
    if(line.includes('|') && i+1<lines.length && /^\s*\|?(\s*:?-{3,}:?\s*\|)+\s*:?-{3,}:?\s*\|?\s*$/.test(lines[i+1])){
      const splitRow=r=>r.trim().replace(/^\|/,'').replace(/\|$/,'').split('|').map(c=>c.trim());
      const headers=splitRow(lines[i]); i+=2;
      const rows=[];
      while(i<lines.length && lines[i].includes('|') && lines[i].trim()){rows.push(splitRow(lines[i])); i++;}
      const thead=`<thead><tr>${headers.map(h=>`<th>${formatInline(h)}</th>`).join('')}</tr></thead>`;
      const tbody=rows.length?`<tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${formatInline(c)}</td>`).join('')}</tr>`).join('')}</tbody>`:'';
      html.push(`<div class="table-wrap"><table>${thead}${tbody}</table></div>`);
      continue;
    }
    const olMatch=line.match(/^\s*(\d+)\.\s+(.*)$/);
    if(olMatch){
      const start=Number(olMatch[1]);
      const items=[];
      while(i<lines.length){
        const m=lines[i].match(/^\s*\d+\.\s+(.*)$/);
        if(!m) break;
        let body=formatInline(m[1]);
        i++;
        const sub=[];
        while(i<lines.length && /^\s*[-*+]\s+(.*)$/.test(lines[i])){
          sub.push(`<li>${formatInline(lines[i].replace(/^\s*[-*+]\s+/,''))}</li>`);
          i++;
        }
        if(sub.length) body+=`<ul>${sub.join('')}</ul>`;
        items.push(`<li>${body}</li>`);
        if(i<lines.length && !lines[i].trim() && i+1<lines.length && /^\s*\d+\.\s+/.test(lines[i+1])) i++;
      }
      html.push(`<ol${start!==1?` start="${start}"`:''}>${items.join('')}</ol>`);
      continue;
    }
    if(/^\s*[-*+]\s+/.test(line)){
      const items=[];
      while(i<lines.length && /^\s*[-*+]\s+/.test(lines[i])){
        items.push(`<li>${formatInline(lines[i].replace(/^\s*[-*+]\s+/,''))}</li>`);
        i++;
      }
      html.push(`<ul>${items.join('')}</ul>`);
      continue;
    }
    const para=[];
    while(i<lines.length && lines[i].trim() && !isBlockStart(lines[i])){para.push(formatInline(lines[i])); i++;}
    html.push(`<p>${para.join('<br>')}</p>`);
  }
  return html.join('');
}
function addMessage(role, text, source='', citations=[]){
  const wrap=document.createElement('div'); wrap.className=`message ${role}`;
  const bodyHtml=role==='assistant'?renderMarkdown(text):`<p>${escapeHtml(text).replace(/\n/g,'<br>')}</p>`;
  const citeHtml=citations.length?`<div class="citations"><strong>Sources</strong><br>${citations.map(c=>c.url?`<a href="${escapeHtml(c.url)}" target="_blank" rel="noopener">${escapeHtml(c.title)}</a>`:escapeHtml(c.title)).join('<br>')}</div>`:'';
  wrap.innerHTML=`<div class="avatar">AI</div><div class="bubble"><div class="bubble-content">${bodyHtml}</div>${source?`<div class="answer-source">Source: ${escapeHtml(source)}</div>`:''}${citeHtml}</div>`;
  chat.appendChild(wrap); chat.scrollTop=chat.scrollHeight;
}
function renderTrace(items=[]){trace.innerHTML=items.length?items.map(x=>`<div class="trace-item">${escapeHtml(x)}</div>`).join(''):'<div class="empty">No trace.</div>';}
async function askAgent(q){
  addMessage('user',q); question.value=''; renderTrace(['Running LangGraph workflow...']); sourceUsed.textContent='Running';
  const btn=form.querySelector('button'); btn.disabled=true;
  try{
    const res=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({question:q})});
    const data=await res.json(); if(!res.ok) throw new Error(data.detail||'Request failed');
    addMessage('assistant',data.answer,data.source_used,data.citations||[]); renderTrace(data.trace||[]); sourceUsed.textContent=data.source_used;
  }catch(e){addMessage('assistant',`Error: ${e.message}`); renderTrace(['Request failed']); sourceUsed.textContent='Error';}
  finally{btn.disabled=false;}
}
form.addEventListener('submit',e=>{e.preventDefault(); const q=question.value.trim(); if(q) askAgent(q);});
document.querySelectorAll('.example').forEach(b=>b.addEventListener('click',()=>askAgent(b.textContent.trim())));

const modal=document.getElementById('uploadModal');
document.getElementById('openUpload').onclick=()=>modal.classList.remove('hidden');
document.getElementById('closeUpload').onclick=()=>modal.classList.add('hidden');
document.getElementById('uploadBtn').onclick=async()=>{
  const file=document.getElementById('fileInput').files[0]; const key=document.getElementById('adminKey').value; const status=document.getElementById('uploadStatus');
  if(!file){status.textContent='Choose a file first.'; return;}
  status.textContent='Indexing document...'; const fd=new FormData(); fd.append('file',file);
  try{const r=await fetch('/api/ingest',{method:'POST',headers:{'X-Admin-Key':key},body:fd}); const d=await r.json(); if(!r.ok) throw new Error(d.detail||'Upload failed'); status.textContent=`Indexed ${d.file}: ${d.chunks} chunks.`;}catch(e){status.textContent=`Error: ${e.message}`;}
};