(() => {
  const root = document.querySelector("#table"), dialog = document.querySelector("#editor");
  const form = document.querySelector("#fields"), message = document.querySelector("#message");
  const params = new URLSearchParams(location.search);
  const id = params.get("id"), invite = location.hash.slice(1);
  let state, shield = params.has("escudo"), busy = false, timer, submit, openScene;
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const values = Object.values;
  const dishes = ["Favorito","Nutritivo","Energético","Rápido"];
  const types = ["Investigação","Combate","Interlúdio"];
  const symbol = kind => icon(["search","d20","book-open"][types.indexOf(kind)]);
  const btn = (cmd, label, key = "", glyph = "", style = "") =>
    `<button type="button" class="ctl ${style}" data-cmd="${cmd}" data-key="${esc(key)}">${glyph ? icon(glyph) : ""}${esc(label)}</button>`;
  const field = (name,label,value="",attrs="required maxlength=100") =>
    `<label>${esc(label)}<input name="${esc(name)}" value="${esc(value)}" ${attrs}></label>`;
  const integer = (name,label,value="",attrs="required") => field(name,label,value,`inputmode="numeric" pattern="-?[0-9]+" ${attrs}`);
  const area = (name,label,value="",attrs="maxlength=3000") =>
    `<label>${esc(label)}<textarea name="${esc(name)}" rows="3" ${attrs}>${esc(value)}</textarea></label>`;
  const select = (name,label,list,selected) =>
    `<label>${esc(label)}<select name="${name}">${list.map(item => {
      const [v,title] = Array.isArray(item) ? item : [item,item];
      return `<option value="${esc(v)}" ${v === selected ? "selected" : ""}>${esc(title)}</option>`;
    }).join("")}</select></label>`;
  const tick = (name,label,checked=false) =>
    `<label class="tick"><input type="checkbox" name="${name}" ${checked ? "checked" : ""}>${esc(label)}</label>`;
  const hint = t => `<p class="muted">${esc(t)}</p>`;
  const row = content => `<div class="row">${content}</div>`;
  const grid = content => `<div class="pair">${content}</div>`;
  const title = (name,control="") => `<div class="between"><h2>${esc(name)}</h2>${control}</div>`;
  const photo = c => c.cover ? `<img class="cover" src="${esc(c.cover)}" alt="">` : '<span class="art" aria-hidden="true"></span>';
  const section = (name,content,control="") => `<section class="panel">${title(name,control)}${content}</section>`;
  const url = (id,shield=false) => "campanhas.html?id=" + encodeURIComponent(id) + (shield ? "&escudo=1" : "");
  const active = () => state.scenes[state.active];
  const own = a => state.gm || a.mine;
  function notify(msg) {
    if (dialog.open) {
      const out = form.querySelector("output");
      out.textContent = msg;
      out.scrollIntoView({block:"nearest"});
      return;
    }
    message.textContent = msg;
    message.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => message.hidden = true, 5500);
  }
  function modal(name,body,save,label="Salvar") {
    submit = save;
    form.onchange = null;
    form.innerHTML = `<header class="between"><h2 id="editor-title">${esc(name)}</h2>${btn("close","Fechar","","x","subtle")}</header>
      ${body}<output role="status"></output>${save ? `<button class="ctl light">${esc(label)}</button>` : ""}`;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }
  async function send(action,data={}) {
    const next = await campaignRequest(id, {action,...data});
    if (!id || state.guest) {
      location.replace(url(next.id));
      return;
    }
    state = next;
    dialog.close();
    render();
  }
  function sceneCmd(action,data={},scene=active()) {
    return send(action,{scene:scene.id,step:scene.step,...data});
  }
  function metadata(edit) {
    modal(edit ? "Editar campanha" : "Criar campanha",
      field("name","Nome da campanha",edit ? state.name : "","required maxlength=90 autofocus") +
      area("description","Descrição",edit ? state.description : "") +
      (edit ? "" : field("player","Seu nome como mestre","","required maxlength=60") +
       hint("O acesso de mestre fica neste navegador. Guarde os dados do site para manter o acesso.")),
      data => send("edit",data), edit ? "Salvar" : "Criar campanha");
  }
  async function join() {
    const agents = readAgents().filter(a => a.attributes && a.className);
    modal(state.guest ? "Entrar na campanha" : "Adicionar agente",
      (state.guest ? field("player","Seu nome","","required maxlength=60") : "") +
      (agents.length ? select("index","Agente da biblioteca",agents.map((a,i)=>[i,a.name + " · " + a.className])) :
        hint("Não há agentes neste navegador. Importe uma ficha abaixo ou crie uma nova.")) +
      field("file","Ou importar ficha do CINCO","","type=file accept=.json,application/json") +
      '<a class="text-link" href="nova-ficha.html" target="_blank" rel="noopener">Criar agente em outra aba ↗</a>' +
      tick("private","Ficha privada · só você e o mestre têm acesso") +
      hint("A mesa terá uma cópia independente. Fichas públicas, inclusive suas anotações, ficam visíveis para os outros jogadores. Seu acesso fica salvo neste navegador."),
      async data => {
        const sheet = data.file.size ? importJSON(await data.file.text())[0] : agents[data.index];
        if (!sheet) throw Error("Escolha ou importe uma ficha.");
        sheet.inventory = restoreInventory(sheet);
        sheet.resources = (await calculateSheet(sheet,loadOf(sheet.inventory,sheet),"sheet")).resources;
        await send("join",{sheet,invite,player:data.player,private:!!data.private,initiative:initiativeProfile(sheet)});
      },state.guest ? "Entrar com agente" : "Adicionar agente");
    window.addEventListener("storage", function refresh(e) {
      if (e.key === agentsKey && dialog.open && form.elements.file && !form.elements.file.files.length) {
        const player = form.elements.player?.value;
        join();
        if (player) form.elements.player.value = player;
      }
      window.removeEventListener("storage",refresh);
    },{once:true});
  }
  function invitation() {
    const link = new URL(url(id),location.href).href + "#" + state.invite;
    modal("Convidar jogadores",field("link","Link de convite",link,"readonly") +
      row(btn("copy","Copiar link","","copy","light") + (navigator.share ? btn("share","Compartilhar","","share") : "")) +
      hint("Quem tiver o link pode entrar na mesa. Renovar o link invalida convites anteriores e mantém os integrantes.") +
      (/^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? hint("Este endereço só funciona neste computador. Para convidar outros dispositivos, acesse a mesa pelo endereço de rede do servidor.") : "") +
      btn("renew","Renovar link"));
  }
  function changeCover() {
    modal("Capa da campanha",field("file","Imagem horizontal","","type=file required accept=image/jpeg,image/webp,image/png") +
      (state.cover ? btn("no-cover","Remover capa") : ""),async ({file})=>{
        const image = await createImageBitmap(file);
        const scale = Math.min(1,1600/image.width,1000/image.height);
        const canvas = document.createElement("canvas");
        canvas.width = image.width*scale;
        canvas.height = image.height*scale;
        canvas.getContext("2d").drawImage(image,0,0,canvas.width,canvas.height);
        image.close();
        await send("cover",{cover:canvas.toDataURL("image/jpeg",.8)});
      });
  }
  function balances(a) {
    return `<div class="stats">${["PV","PE","SAN"].map(k=>`<span>${k} <b>${esc(a.current?.[k] ?? a.resources[k])}</b> / ${esc(a.resources[k])}</span>`).join("")}</div>`;
  }
  function sheetLink(a) {
    if (!a?.sheet) return "";
    if (!own(a)) return btn("view","Ver ficha",a.id);
    return `<a class="ctl" href="ficha.html?id=${a.id}&amp;campanha=${id}${shield ? "&amp;escudo=1" : ""}">Abrir ficha ${icon("arrow-right")}</a>`;
  }
  function agentsPanel() {
    const cards = values(state.agents).map(a=>{
      const data = a.sheet;
      const player = state.members.find(p=>p.id===a.player);
      const info = [player.name,a.mine && "Seu agente",a.hidden && "Oculto",a.private && "Privada"].filter(Boolean).join(" · ");
      return `<article class="person"><div class="identity">${data?.photo ? `<img alt="" src="${esc(data.photo)}">` : icon("user")}
        <div><h3>${esc(a.name)}</h3>${hint(info)}${data ? hint(data.className + " · NEX " + data.nex + "%") : ""}</div></div>
        ${data ? balances(data) : ""}${row(sheetLink(a) +
          (a.mine ? btn("privacy",a.private ? "Tornar pública" : "Privar ficha",a.id) + btn("export","Exportar",a.id) : "") +
          (state.gm ? btn("hide",a.hidden ? "Reexibir" : "Ocultar",a.id) : ""))}</article>`;
    }).join("");
    return section("Agentes",cards || hint("Nenhum agente visível na campanha."),btn("join","Adicionar agente","","plus"));
  }
  function view(a) {
    const data = a.sheet;
    const entries = list => (list || []).map(item=>typeof item==="string" ? item : [item.name,item.description,item.damage].filter(Boolean).join(" · ")).join("\n");
    const stats = localSheetStats({...data,origin:data.homebrew ? "" : data.origin,...capacityOptions(data),load:loadOf(data.inventory,data),unrestricted:true});
    modal(a.name,hint("Somente leitura · " + [data.className,data.origin,"NEX "+data.nex+"%"].join(" · ")) + balances(data) +
      hint("Defesa " + stats.defense + " · Deslocamento " + stats.speed + " m · Limite " + stats.effortLimit + " PE") +
      hint(Object.entries(equipmentAttributes(data)).map(([k,v])=>k+" "+v).join(" · ")) +
      [["Perícias",Object.keys(skillData).map(k=>k+" "+skillModifiers(data,k,stats.overloaded).total).join(" · ")],
        ["Habilidades",entries([...(data.abilities||[]),...(data.addedAbilities||[])])],["Rituais",entries(data.rituals)],
        ["Inventário",entries(data.inventory)],["Condições",entries(data.conditions)],["Perfil",[data.description,data.history,data.objective,data.notes].filter(Boolean).join("\n")]]
      .filter(([,v])=>v).map(([k,v])=>`<h3>${k}</h3>${hint(v)}`).join(""));
  }
  function pointFields() {
    return `<fieldset>${field("point","Ponto de interesse") + integer("dt","DT sugerida",15) +
      area("clues","Pistas complementares · uma por linha","","required") + btn("drop","Remover ponto")}</fieldset>`;
  }
  function createScene() {
    modal("Criar cena",field("name","Nome da cena") + select("kind","Tipo de cena",types) + '<div id="options"></div>',d=>{
      const data = {name:d.name,kind:d.kind};
      if (d.kind==="Combate") data.tie = d.tie;
      if (d.kind==="Investigação") {
        data.basic = d.basic;
        data.limit = +d.limit;
        data.pressure = !!d.pressure;
        data.points = [...form.querySelectorAll("fieldset")].map(f=>({
          name:f.elements.point.value,dt:+f.elements.dt.value,clues:f.elements.clues.value.split("\n").map(t=>t.trim()).filter(Boolean),
        }));
      }
      if (d.kind==="Interlúdio") Object.assign(data,{rest:d.rest,meals:dishes.filter(k=>d[k])});
      return send("scene",data);
    },"Criar cena");
    const refresh = () => {
      const kind = form.elements.kind.value;
      form.querySelector("#options").innerHTML = kind==="Combate" ?
        select("tie","Desempate", [["book","Nova rolagem entre empatados · livro, p. 83"],["agi","Maior Agilidade, depois sorte"]]) +
        hint("Adicione criaturas e NPCs depois de criar a cena. Os agentes entram ao iniciar.") :
        kind==="Investigação" ? area("basic","Pista básica · revelada no início","","required maxlength=2000") +
        select("limit","Urgência",[[6,"Muito baixa · 6 rodadas"],[5,"Baixa · 5 rodadas"],[4,"Média · 4 rodadas"],[3,"Alta · 3 rodadas"],[2,"Muito alta · 2 rodadas"]],4) +
        tick("pressure","A cada três falhas, reduzir o prazo em uma rodada") +
        '<div id="points">' + pointFields() + '</div>' + btn("point","Adicionar ponto","","plus") :
        select("rest","Condições de descanso",["Precária","Normal","Confortável","Luxuosa"],"Normal") +
        "<h3>Pratos disponíveis</h3>" + dishes.map(k=>tick(k,k,true)).join("");
    };
    refresh();
    form.elements.kind.onchange = refresh;
  }

  function investigate(s) {
    const points = s.points.map((p,i)=>`<article><h3>${esc(p.name)} ${state.gm ? "· DT " + p.dt : ""}</h3>
      ${(state.gm ? p.clues : p.found).map((clue,j)=>hint((p.found.length>j ? "✓ " : "Oculta · ")+clue)).join("") || hint("Nenhuma pista descoberta.")}</article>`).join("");
    const turn = state.gm && s.status==="live" && !s.expired ? row(values(state.agents).filter(a=>!s.done.includes(a.id))
      .map(a=>btn("search",a.name + (s.helped.includes(a.id) ? " · +2" : ""),a.id,"search")).join("")) : "";
    return hint(s.expired ? "Prazo esgotado · encerre a investigação." : "Rodada "+Math.min(s.round,s.limit)+" de "+s.limit) +
      `<div class="callout"><b>Pista básica</b>${hint(s.basic)}</div>` + points + (turn ? "<h3>Registrar ação</h3>"+turn : "");
  }
  function search(key) {
    const s = active();
    modal("Turno de " + state.agents[key].name,select("mode","Ação",["Procurar pistas","Facilitar investigação","Ajudar","Habilidade ou item"]) +
      field("skill","Perícia e abordagem","","maxlength=150") + '<div id="options"></div>',
      d=>sceneCmd("investigate",{unit:key,mode:d.mode,skill:d.skill,point:+d.point,clue:d.clue ? Number(d.clue) : 0,dt:+d.dt,value:+d.value,impossible:!!d.impossible}),"Registrar ação");
    const refresh = () => {
      const mode = form.elements.mode.value, search = mode==="Procurar pistas";
      form.querySelector("#options").innerHTML = (search ? select("point","Local",s.points.map((p,i)=>[i,p.name])) + '<div id="clue-choice"></div>' : "") +
        (search || mode==="Facilitar investigação" ? hint("DT 15 para ações simples, 20 para complexas e 25 para difíceis." + (search && s.helped.includes(key) ? " O sistema soma +2 pela ajuda." : "")) +
        grid(integer("dt","DT",search ? s.points[0].dt : 15) + integer("value","Total do teste")) +
        tick("impossible","Sem chance de sucesso · gastar a ação sem teste") : hint("Registre na descrição como o agente ajudou ou o que usou."));
      if (search) {
        const choose = () => {
          const point = s.points[form.elements.point.value];
          form.elements.dt.value = point.dt;
          const clues = point.clues.map((line,i)=>[i,line]).slice(point.found.length);
          form.querySelector("#clue-choice").innerHTML = clues.length ? select("clue","Pista em caso de sucesso",clues) : hint("Todas as pistas deste ponto já foram encontradas.");
        };
        form.elements.point.onchange = choose;
        choose();
      }
      if (form.elements.impossible) form.elements.impossible.onchange = () => form.elements.value.disabled = form.elements.impossible.checked;
    };
    form.elements.mode.onchange = refresh;
    refresh();
  }
  function restPanel(s) {
    const agents = values(state.agents).filter(own);
    return hint("Descanso " + s.rest.toLowerCase() + " · Até duas ações por agente. " + (s.status==="live" ? "A recuperação será aplicada ao encerrar." : "Recuperação aplicada.")) +
      agents.map(a=>{
        const p = s.plans[a.id], result = s.results[a.id];
        return `<article>${title(a.name,s.status==="live" ? btn("plan",p ? "Alterar ações" : "Escolher ações",a.id) : "")}
          ${hint(p ? [...p.actions,...p.meals.slice(0,result.chef ? 2 : 1)].join(" · ") || "Sem ações" : "Aguardando escolha")}
          ${p ? `<b>${Object.entries(result.gain).map(([k,v])=>"+"+v+" "+k).join(" · ")}</b>` + p.reviews.map(r=>hint("Revisão · "+state.scenes[r.id].name+" · "+r.skill+" · "+(r.value+result.review))).join("") : ""}
          ${s.status==="live" ? balances(a.sheet) : ""}</article>`;
      }).join("");
  }
  function plan(key) {
    const s = active(), a = state.agents[key], p = s.plans[key] || {actions:[],meals:[],reviews:[],repairs:[]};
    const cases = values(state.scenes).filter(t=>t.kind==="Investigação" && t.status==="ended");
    const items = (a.sheet.inventory || []).map((x,j)=>x.broken ? [j,x.name] : null).filter(Boolean);
    const actions = [["","Nenhuma"],...(s.meals.length ? ["Alimentar-se"] : []),"Dormir","Exercitar-se","Ler",
      ...(items.length ? ["Manutenção"] : []),"Relaxar",...(cases.length ? ["Revisar caso"] : [])];
    modal("Interlúdio · "+a.name, balances(a.sheet) +
      hint("Dormir recupera PV e PE. Relaxar recupera SAN. Exercício e leitura reservam +1d6 para um teste físico ou mental. Para manutenção, marque 0 PV no item quebrado pelo inventário. A revisão exige uma investigação encerrada.") +
      grid([0,1].map(i=>select("act"+i,"Ação "+(i+1),actions,p.actions[i])).join("")) + '<div id="options"></div>',d=>{
        const actions = [d.act0,d.act1].filter(Boolean);
        const repairs = [], reviews = [];
        for (let i=0;i<2;i++) {
          if (d["act"+i]==="Manutenção") repairs.push(+d["repair"+i]);
          if (d["act"+i]==="Revisar caso") reviews.push({id:d["case"+i],skill:d["skill"+i],value:+d["value"+i]});
        }
        return sceneCmd("plan",{unit:key,previous:s.plans[key] || null,actions,repairs,reviews,meals:[d.meal,d.extra].filter(Boolean)});
      },"Confirmar ações");
    const refresh = () => {
      let r=0, m=0;
      form.querySelector("#options").innerHTML = [0,1].map(i=>{
        const action = form.elements["act"+i].value;
        if (action==="Alimentar-se") return select("meal","Prato",s.meals,p.meals[0]) +
          select("extra","Segundo benefício · só com Chef cozinhando",[["","Sem segundo prato"],...s.meals],p.meals[1]) +
          hint("Favorito dá +2 SAN ao relaxar. Nutritivo e Energético aumentam a recuperação de PV ou PE ao dormir. Rápido dá +5 na revisão.");
        if (action==="Manutenção") return select("repair"+i,"Item quebrado",items,p.repairs[m++]);
        if (action==="Revisar caso") {
          const prev = p.reviews[r++];
          return select("case"+i,"Revisar investigação",cases.map(t=>[t.id,t.name]),prev?.id) +
            field("skill"+i,"Perícia e abordagem",prev?.skill) + integer("value"+i,"Total sem bônus de prato",prev?.value);
        }
        return "";
      }).join("");
    };
    form.elements.act0.onchange = form.elements.act1.onchange = refresh;
    refresh();
  }
  function finish() {
    const s = active();
    const reviews = Object.entries(s.plans || {}).flatMap(([k,p])=>p.reviews.map((r,i)=>
      integer(k+"-"+i,"DT · "+state.agents[k].name+" · "+state.scenes[r.id].name+" · "+r.skill,15)));
    modal("Encerrar "+s.name+"?",hint(s.kind==="Interlúdio" ? "Aplique a recuperação exibida. Quem não escolheu ações ficará sem benefícios." : "A cena ficará no histórico da campanha.") + reviews.join(""),
      d=>sceneCmd("end",{dts:Object.fromEntries(Object.entries(s.plans||{}).map(([k,p])=>[k,p.reviews.map((_,i)=>+d[k+"-"+i])]))}),"Encerrar cena");
  }
  function threatForm(scene,key="",template=0) {
    openScene = scene;
    const u = key ? scene.units[key] : threatTemplates[template];
    modal(key ? "Editar ficha" : "Adicionar criatura ou NPC",
      (key ? "" : select("model","Modelo de ficha",threatTemplates.map((m,i)=>[i,m.name||"Personalizar do zero"]),template)) +
      field("name","Nome",u.name,"required maxlength=80") + tick("enemy","Inimigo · iniciativa em grupo",u.enemy) +
      grid(integer("hp","PV atuais",u.hp)+integer("max","PV máximos",u.max)+integer("agi","AGI",u.agi) +
        integer("dice","Iniciativa · dados",u.dice)+integer("bonus","Iniciativa · bônus",u.bonus) +
        Object.entries(u.info).slice(0,7).map(([k,v])=>field(k,k,v,"maxlength=100")).join("")) +
      hint("Separe as ações por linha. Escreva dados como 2d20+5 e 1d6+3 para habilitar os botões de rolagem.") +
      Object.entries(u.info).slice(7).map(([k,v])=>["Ataques","Habilidades e ações","Condições e notas"].includes(k) ?
        area(k,k,v,"maxlength=8000") : field(k,k,v,"maxlength=500")).join(""),
      d=>sceneCmd("threat",{id:key,name:d.name,enemy:!!d.enemy,hp:+d.hp,max:+d.max,agi:+d.agi,dice:+d.dice,bonus:+d.bonus,
        info:Object.fromEntries(Object.keys(u.info).map(k=>[k,d[k]]))},scene),key ? "Salvar ficha" : "Adicionar à cena");
    if (!key) form.elements.model.onchange = ()=>threatForm(scene,"",+form.elements.model.value);
  }
  function threatCard(scene,key) {
    openScene = scene;
    const u = scene.units[key], t=u.info, live = scene.status==="live";
    let actions=[];
    function use(label,formula="",test=false) {
      actions.push({unit:key,label:label.slice(0,160),formula,test});
      return btn("use",formula || "Usar",actions.length-1,formula ? "d20" : "check");
    }
    const fields = Object.entries(t).slice(7).filter(([,v])=>v).map(([name,value])=>
      `<article><h3>${esc(name)}</h3>${value.split("\n").map(line=>{
        const dice = line.match(/\b\d{1,2}d(?:100|20|12|10|8|6|4)(?:[+-]\d+)?\b/gi)||[];
        const controls = dice.map((d,i)=>{
          if (name!=="Ataques") return use(line,d,/d20/i.test(d));
          const [,threshold=20,multiplier=2] = line.match(/\b(1[0-9]|20)\/x([2-5])\b/i) || [];
          if (i===0 && /d20/i.test(d)) {
            const attempts = Number(line.match(/(?:^|\s)[×x](\d+)/)?.[1] || 1);
            actions.push({unit:key,label:line.slice(0,160),formula:d,test:true,attack:true,threshold:+threshold,attempts});
            return btn("use","Atacar"+(attempts>1 ? " ×"+attempts : "")+" · "+d,actions.length-1,"d20");
          }
          if (i!==1) return use(line,d);
          const critical = d.replace(/^\d+/,n=>Number(n)*multiplier);
          const regular = use(line,d);
          actions.push({unit:key,label:"Crítico · "+line.slice(0,140),formula:critical});
          return regular + btn("use","Crítico · "+critical,actions.length-1,"d20");
        }).join("") +
          (name==="Habilidades e ações" ? use(line) : "");
        return hint(line) + (live && controls ? row(controls) : "");
      }).join("")}</article>`).join("");
    modal(u.name,hint(t["Tipo e tamanho"]+" · VD "+t.VD+" · Defesa "+t.Defesa) +
      `<div class="callout"><strong>${u.hp} / ${u.max} PV ${u.hp<=Math.floor(u.max/2) ? "· Machucado" : ""}</strong>
        <meter min="0" max="${u.max}" value="${u.hp}"></meter>${hint("Machucado em "+Math.floor(u.max/2)+" · Iniciativa "+u.dice+"d20 "+(u.bonus<0?"":"+")+u.bonus)}</div>` +
      grid(integer("hp","Atualizar PV",u.hp)+btn("edit-unit","Editar ficha",key,"pencil")) +
      `<div class="attributes">${["AGI","FOR","INT","PRE","VIG"].map(k=>`<div>${k}<b>${esc(k==="AGI" ? u.agi : t[k])}</b></div>`).join("")}</div>` +
      hint("Crítico padrão 20/x2. Atacar rola todos os testes indicados por ×. Role o dano de cada acerto. Ameaças não bloqueiam, esquivam ou contra-atacam.") +
      fields + (live ? field("formula","Rolagem adicional","","placeholder=2d6+3") + btn("custom","Rolar dados","","d20") : ""),
      scene.status==="ended" ? null : d=>sceneCmd("threat",{...u,id:key,hp:+d.hp},scene),"Salvar PV");
    if (scene.status==="ended") form.querySelector(".pair").hidden=true;
    form.rolls = actions;
    form.unit = key;
  }
  function combat(s) {
    const gm=state.gm, live=s.status==="live";
    const missing=values(state.agents).filter(a=>!s.units[a.id]);
    const items=s.order.map(k=>{
      const u=s.units[k], a=state.agents[k], current=k===s.current;
      const canRoll = live && (gm || a?.mine) && (u.value==null || (!s.round && gm));
      const buttons=(a ? sheetLink(a) : gm ? btn("unit","Ficha",k) : "") +
        (canRoll ? btn("initiative",u.value==null?"Iniciativa":"Corrigir",k,"d20") : "") +
        (gm && live && !s.round ? btn("surprise",u.first===2 ? "Remover surpresa" : "Surpreendido",k) : "") +
        (gm && live && u.waiting ? btn("resume","Agir agora",k) : "") +
        (gm && live ? btn("exclude","Remover",k,"","subtle") : "");
      return `<article class="fighter ${current ? "acting" : ""}"><div class="identity"><b class="score">${u.value ?? "–"}</b><div>
        <h3>${esc(u.name)}</h3>${hint([current && "Vez de agir",u.first>Math.max(1,s.round) && "A partir da rodada "+u.first,
          u.waiting && "Aguardando",s.done?.includes(k) && "Já agiu",u.info && u.hp+"/"+u.max+" PV"].filter(Boolean).join(" · "))}</div></div>${row(buttons)}</article>`;
    }).join("");
    return (live ? `<div class="callout"><h3>${s.round ? "Rodada "+s.round+" · "+(s.paused ? "Em pausa" : esc(s.units[s.current]?.name || "Aguardando avanço")) : "Iniciativa"}</h3>
      ${!s.round ? hint("Role pelo sistema ou informe o total. Inimigos usam um teste conjunto com o menor bônus.") : ""}
      ${gm ? row(s.round ? btn("pause",s.paused?"Retomar":"Pausar") + (s.paused ? "" :
        (s.current ? btn("delay","Atrasar turno") : "") + btn("next","Avançar","","arrow-right","light")) :
        btn("rollAll","Rolar pendentes","","d20") + btn("begin","Começar rodadas","","arrow-right","light")) : ""}</div>` : "") +
      (items || hint("Nenhum participante na cena.")) +
      (gm && s.status!=="ended" ? row(btn("threat","Adicionar criatura ou NPC",s.id,"plus") +
        (live && missing.length ? btn("include","Incluir agente") : "")) : "");
  }

  function sceneContent(s) {
    return s.kind==="Combate" ? combat(s) : s.kind==="Investigação" ? investigate(s) : restPanel(s);
  }
  function scenesPanel() {
    return section("Cenas",values(state.scenes).map(s=>{
      const live=s.status==="live", ready=s.status==="planned";
      return `<article class="between"><div class="identity">${symbol(s.kind)}<div><h3>${esc(s.name)}</h3>
        ${hint(s.kind+" · "+(live?"Em andamento":ready?"Planejada":"Encerrada"))}</div></div>${row(
          (!live && (!ready || state.gm) ? btn("details","Ver cena",s.id) : "") +
          (state.gm && ready && !state.active ? btn("start","Iniciar",s.id) : ""))}</article>`;
    }).join("") || hint("Nenhuma cena criada."),state.gm ? btn("new-scene","Criar cena","","plus") : "");
  }
  function render() {
    if (!id) {
      root.innerHTML = `<div class="between"><h1>Campanhas</h1>${btn("new","Criar campanha","","plus","light")}</div>
        ${hint("Crie uma mesa ou entre pelo link de convite do mestre.")}
        <div class="gallery">${state.map(c=>`<a href="${url(c.id)}" class="tile">${photo(c)}<div>
        <small>${c.gm ? "Mestre" : "Jogador"}</small><h2>${esc(c.name)}</h2>${hint(c.description)}</div></a>`).join("")}</div>
        ${!state.length ? `<div class="blank">${icon("flag")}<h2>Sua primeira campanha</h2>
          ${hint("Convide o grupo, prepare pistas e conduza as rodadas pelo escudo do mestre.")}</div>` : ""}`;
      return;
    }
    const c=state, gm=c.gm;
    shield=shield && gm;
    const s=c.guest ? null : active();
    document.title=c.name+" — CINCO";
    const header = `<div class="between"><a class="ctl subtle" href="campanhas.html">${icon("arrow-left")}Campanhas</a>
      ${gm ? btn("shield",shield ? "Voltar à campanha":"Escudo do mestre","","shield","light") : ""}</div>`;
    const hero = shield ? `<div><small>Escudo do mestre</small><h1>${esc(c.name)}</h1></div>` :
      `<header class="hero">${photo(c)}<div><small>${c.guest?"Convite de campanha":gm?"Mestre":"Jogador"}</small><h1>${esc(c.name)}</h1>${hint(c.description)}</div></header>`;
    if (c.guest) {
      root.innerHTML=header+hero+row(btn("join","Escolher agente","","user","light"));
      return;
    }
    const players=section("Jogadores",c.members.map(p=>`<article class="between"><h3>${esc(p.name)}</h3>${hint(p.id===c.master?"Mestre":"Jogador")}</article>`).join(""));
    const log = shield ? section("Registro da mesa",'<div class="log">'+(c.log.map(([time,txt])=>`<article><time>${new Date(time*1000).toLocaleTimeString("pt-BR")}</time> ${esc(txt)}</article>`).join("") || hint("As rolagens das fichas da campanha aparecerão aqui."))+"</div>") : "";
    const notes = shield ? section("Anotações",hint(c.notes||"Visíveis apenas para o mestre."),btn("notes","Editar","","pencil")) : "";
    const controls=gm ? row((shield ? btn("notes","Anotações","","pencil") :
      btn("cover",c.cover?"Alterar capa":"Adicionar capa","","camera")+btn("invite","Convidar jogadores","","share")+
      btn("edit","Editar campanha","","pencil"))+btn("new-scene","Criar cena","","plus")) : "";
    const current=s ? `<section class="panel live"><small>${esc(s.kind)} · Em andamento</small>${title(s.name,gm ? btn("finish","Encerrar cena","","","danger") : "")}${sceneContent(s)}</section>` : "";
    root.innerHTML=header+hero+controls+`<div class="columns"><div>${current}${shield?agentsPanel():scenesPanel()}${shield ? scenesPanel() : agentsPanel()}</div>
      <aside>${log}${notes}${players}${shield && !s ? btn("mission","Finalizar missão") : ""}</aside></div>`;
  }
  async function handle(cmd,k) {
    const s=state.scenes?.[k] || (id && !state.guest && active());
    const a=state.agents?.[k];
    switch(cmd) {
      case "close": dialog.close(); return;
      case "new": return metadata(false);
      case "edit": return metadata(true);
      case "join": return join();
      case "cover": return changeCover();
      case "no-cover": return send("cover",{cover:""});
      case "invite": return invitation();
      case "renew": if (confirm("Invalidar o link atual?")) { await send("invite"); invitation(); } return;
      case "share": return navigator.share({title:state.name,url:form.elements.link.value});
      case "copy":
        form.elements.link.select();
        if (navigator.clipboard) await navigator.clipboard.writeText(form.elements.link.value);
        else if (!document.execCommand("copy")) throw Error("Copie o endereço selecionado.");
        return notify("Link copiado.");
      case "shield":
        shield=!shield;
        history.replaceState(null,"",url(id,shield));
        return render();
      case "notes": return modal("Anotações do mestre",area("notes","Notas privadas",state.notes,"maxlength=50000 rows=12"),d=>send("notes",d));
      case "privacy": return send(cmd,{id:k,value:!a.private});
      case "hide": return send(cmd,{id:k,value:!a.hidden});
      case "export": return exportAgent(a.sheet);
      case "view": return view(a);
      case "new-scene": return createScene();
      case "point": return form.querySelector("#points").insertAdjacentHTML("beforeend",pointFields());
      case "details":
        openScene = s;
        return modal(s.name,s.status==="planned" && s.kind!=="Combate" ?
          (s.kind==="Investigação" ? hint(s.basic)+s.points.map(p=>hint(p.name+" · DT "+p.dt+"\n"+p.clues.join("\n"))).join("") :
            hint(s.rest+" · "+s.meals.join(" · "))) : sceneContent(s));
      case "start": return sceneCmd(cmd,{},s);
      case "finish": return finish();
      case "plan": return plan(k);
      case "search": return search(k);
      case "threat": return threatForm(s);
      case "unit": return threatCard(dialog.open && openScene ? openScene : s,k);
      case "edit-unit": return threatForm(openScene,k);
      case "use": case "custom": {
        const action=cmd==="use" ? form.rolls[k] : {unit:form.unit,label:"Rolagem adicional",formula:form.elements.formula.value};
        const pos=dialog.scrollTop;
        const hp = form.elements.hp.value;
        await sceneCmd("use",action);
        threatCard(active(),action.unit);
        form.elements.hp.value=hp;
        dialog.scrollTop=pos;
        const result = form.querySelector("output");
        form.querySelector("header").after(result);
        result.textContent=state.log[0][1];
        result.scrollIntoView({block:"nearest"});
        return;
      }
      case "include": return modal("Incluir agente",select("unit","Agente",values(state.agents).filter(a=>!s.units[a.id]).map(a=>[a.id,a.name])) +
        hint("Quem chega após o início das rodadas age na rodada seguinte."),d=>sceneCmd("include",d));
      case "exclude": if (confirm("Retirar "+s.units[k].name+" desta cena?")) return sceneCmd(cmd,{unit:k}); return;
      case "initiative": return modal("Iniciativa · "+s.units[k].name,integer("value","Total informado",s.units[k].value ?? "")+
        btn("automatic","Rolar pelo sistema",k,"d20"),d=>sceneCmd("initiative",{unit:k,value:+d.value}),"Registrar total");
      case "automatic": return sceneCmd("initiative",{unit:k});
      case "delay": {
        const u=s.units[s.current];
        return modal("Atrasar · "+u.name,hint("A iniciativa menor vale até o fim do combate. O mínimo é "+(-u.bonus)+". Deixe em branco para esperar e escolher quando agir.")+
          integer("value","Nova iniciativa","",""),d=>sceneCmd("delay",{value:d.value===""?null:+d.value}),"Atrasar");
      }
      case "mission": if (confirm("Encerrar os bônus de leitura e exercício de todos os agentes?")) return send("mission"); return;
      default: return sceneCmd(cmd,{unit:k});
    }
  }
  async function run(fn) {
    if (busy) return;
    busy=true;
    try {
      const job=fn();
      if (dialog.open) form.inert=true;
      await job;
    } catch (error) {
      if (error.name!=="AbortError") notify(error.message);
    } finally {
      form.inert=false;
      busy=false;
    }
  }
  document.addEventListener("click",event=>{
    const b=event.target.closest("[data-cmd]");
    if (!b) return;
    if (b.dataset.cmd==="drop") { b.closest("fieldset").remove(); return; }
    run(()=>handle(b.dataset.cmd,b.dataset.key));
  });
  form.onsubmit=e=>{
    e.preventDefault();
    if (submit) run(()=>submit(Object.fromEntries(new FormData(form))));
  };
  async function poll() {
    if (document.hidden || dialog.open || busy || !state || state.guest || !id) return;
    try {
      const newer=await campaignRequest(id,null,"",state.version);
      if (newer && newer.version>state.version && !dialog.open && !busy) {
        state=newer;
        render();
      }
    } catch { notify("Conexão interrompida. Tentando reconectar…"); }
  }
  campaignRequest(id,null,invite).then(c=>{
    state=c;
    if (id && !c.guest && location.hash) history.replaceState(null,"",url(id,shield));
    render();
    if (id && !c.guest) {
      setInterval(poll,2200);
      document.addEventListener("visibilitychange",poll);
      window.addEventListener("pageshow",poll);
    }
  }).catch(error=>{
    root.innerHTML=`<h1>Campanhas</h1>${hint(error.message)}<a class="ctl" href="../index.html">Voltar à biblioteca</a>`;
  });
})();
