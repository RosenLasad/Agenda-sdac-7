/* SDAC Studio: local A4 landscape PDF generator. No network or third-party code. */
(function(root){
  'use strict';
  const W=841.89,H=595.28,M=34,S=2.5,BOTTOM=H-47,LINE=14,PAD=7;
  const ascii=s=>new TextEncoder().encode(s);
  function pdfFromImages(images){
    const parts=[],offsets=[0];let length=0;
    function push(bytes){if(typeof bytes==='string')bytes=ascii(bytes);parts.push(bytes);length+=bytes.length;}
    function obj(id,body,stream){offsets[id]=length;push(id+' 0 obj\n'+body);if(stream){push('\nstream\n');push(stream);push('\nendstream');}push('\nendobj\n');}
    push('%PDF-1.4\n');push(new Uint8Array([37,226,227,207,211,10]));
    obj(1,'<< /Type /Catalog /Pages 2 0 R >>');
    obj(2,'<< /Type /Pages /Count '+images.length+' /Kids ['+images.map((_,i)=>(3+i*3)+' 0 R').join(' ')+'] >>');
    images.forEach((img,i)=>{const page=3+i*3,image=page+1,content=page+2;
      obj(page,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+W+' '+H+'] /Resources << /XObject << /Im0 '+image+' 0 R >> >> /Contents '+content+' 0 R >>');
      obj(image,'<< /Type /XObject /Subtype /Image /Width '+img.width+' /Height '+img.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+img.bytes.length+' >>',img.bytes);
      const commands=ascii('q\n'+W+' 0 0 '+H+' 0 0 cm\n/Im0 Do\nQ\n');
      obj(content,'<< /Length '+commands.length+' >>',commands);
    });
    const xref=length;push('xref\n0 '+offsets.length+'\n0000000000 65535 f \n');
    for(let i=1;i<offsets.length;i++)push(String(offsets[i]).padStart(10,'0')+' 00000 n \n');
    push('trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
    return new Blob(parts,{type:'application/pdf'});
  }
  function create(model){
    const images=[];let canvas,ctx,y,page=0,columns,group;
    const color='#252525',muted='#555555',accent='#742735',border='#c8c8c8';
    function font(size,bold){ctx.font=(bold?'bold ':'')+size+'px Arial, sans-serif';}
    function text(t,x,baseline,size=11,bold=false,fill=color){font(size,bold);ctx.fillStyle=fill;ctx.fillText(String(t),x,baseline);}
    function wrap(value,width){
      font(10.5,false);const out=[];
      String(value??'').replace(/\r\n?/g,'\n').split('\n').forEach(paragraph=>{
        let line='';for(const word of paragraph.split(/\s+/).filter(Boolean)){
          const trial=line?line+' '+word:word;if(ctx.measureText(trial).width<=width){line=trial;continue;}
          if(line){out.push(line);line='';}if(ctx.measureText(word).width<=width){line=word;continue;}
          for(const ch of Array.from(word)){if(line&&ctx.measureText(line+ch).width>width){out.push(line);line='';}line+=ch;}
        }out.push(line);
      });return out.length?out:[''];
    }
    function finish(){if(!canvas)return;
      ctx.strokeStyle=border;ctx.beginPath();ctx.moveTo(M,H-35);ctx.lineTo(W-M,H-35);ctx.stroke();
      text('Programmazione soggetta ad aggiornamenti.',M,H-20,9,false,muted);
      ctx.textAlign='right';text('Pagina '+page,W-M,H-20,9,false,muted);ctx.textAlign='left';
      const raw=atob(canvas.toDataURL('image/jpeg',0.95).split(',')[1]);const bytes=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
      images.push({bytes,width:canvas.width,height:canvas.height});canvas.width=1;canvas.height=1;canvas=null;
    }
    function cell(x,top,w,h,fill){if(fill){ctx.fillStyle=fill;ctx.fillRect(x,top,w,h);}ctx.strokeStyle=border;ctx.lineWidth=.6;ctx.strokeRect(x,top,w,h);}
    function start(continued){finish();page++;canvas=document.createElement('canvas');canvas.width=Math.round(W*S);canvas.height=Math.round(H*S);ctx=canvas.getContext('2d',{alpha:false});ctx.scale(canvas.width/W,canvas.height/H);ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);ctx.textBaseline='alphabetic';
      text('SDAC · Calendario cortometraggi',M,49,22,true,accent);
      text('Scuola d’Arte Cinematografica di Genova · Anno accademico '+model.year,M,66,11,false,muted);
      text(model.versionLabel,M,83,9.5,false,muted);
      text(group.name+' · '+group.rows.length+' cortometraggi'+(continued?' (segue)':''),M,112,16,true);
      y=123;let x=M;columns.forEach(c=>{cell(x,y,c.w,29,'#eeeeee');text(c.label,x+PAD,y+19,10.5,true);x+=c.w;});y+=29;
    }
    const avail=W-2*M;
    const dateWidths=model.crew||model.notes?[76,109,109]:[110,130,130];
    const rest=avail-dateWidths.reduce((a,b)=>a+b,0);
    let first=rest,crew=0,notes=0;
    if(model.crew&&model.notes){first=rest*.32;crew=rest*.38;notes=rest-first-crew;}
    else if(model.crew){first=rest*.48;crew=rest-first;}
    else if(model.notes){first=rest*.48;notes=rest-first;}
    columns=[{label:'Regista / titolo',w:first},{label:'Ritiro',w:dateWidths[0]},{label:'Riprese',w:dateWidths[1]},{label:'Montaggio',w:dateWidths[2]}];
    if(model.crew)columns.push({label:'Troupe',w:crew});if(model.notes)columns.push({label:'Note',w:notes});
    for(const g of model.groups){group=g;start(false);
      if(!g.rows.length){text('Nessuna produzione prevista per questo corso.',M,y+23,11,false,muted);continue;}
      for(const row of g.rows){
        const lines=columns.map((c,i)=>wrap(row[i],c.w-2*PAD));const max=Math.max(...lines.map(a=>a.length));let at=0;
        // Keep ordinary rows together, but split long notes/crews cleanly over pages.
        const fullHeight=Math.max(29,2*PAD+max*LINE);
        if(y+fullHeight>BOTTOM&&fullHeight<=BOTTOM-152&&y>152)start(true);
        while(at<max){let capacity=Math.floor((BOTTOM-y-2*PAD)/LINE);if(capacity<1){start(true);capacity=Math.floor((BOTTOM-y-2*PAD)/LINE);}
          const count=Math.min(capacity,max-at),height=Math.max(29,2*PAD+count*LINE);
          if(y+height>BOTTOM){start(true);continue;}
          let x=M;columns.forEach((c,i)=>{cell(x,y,c.w,height,null);let block=lines[i].slice(at,at+count);if(at&&i===0&&!block.length)block=['(segue)'];block.forEach((line,j)=>text(line,x+PAD,y+PAD+10+j*LINE,10.5,false));x+=c.w;});
          y+=height;at+=count;if(at<max)start(true);
        }
      }
    }
    finish();return pdfFromImages(images);
  }
  root.SDACFilmsPDF={create};
})(window);
