(() => {
  const root = document.querySelector("#table"), dialog = document.querySelector("#editor");
  const form = document.querySelector("#fields"), message = document.querySelector("#message");
  const params = new URLSearchParams(location.search);
  const id = params.get("id"), invite = location.hash.slice(1);
  const showNotices = campaignNotices(id);
  let state, shield = params.has("escudo"), busy = false, timer, submit, openScene;
  const esc = v => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const values = Object.values;
  const dishes = ["Favorito","Nutritivo","Energético","Rápido"];
  const types = ["Investigação","Combate","Interlúdio"];
  const roundModes = [["automatic","Automático · turnos, duração e PE"],["manual","Manual · o mestre escolhe quem age"]];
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
  const canEdit = a => a.mine || (state.gm && a.gmEdit !== false);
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
      ${body}<output role="status"></output>${save && label ? `<button class="ctl light">${esc(label)}</button>` : ""}`;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
  }
  async function send(action,data={},keepOpen=false) {
    const next = await campaignRequest(id, {action,...data});
    if (!id || state.guest) {
      location.replace(url(next.id));
      return;
    }
    state = next;
    if (!keepOpen) dialog.close();
    render();
  }
  function sceneCmd(action,data={},scene=active()) {
    return send(action,{scene:scene.id,step:scene.step,...data});
  }
  function metadata(edit) {
    modal(edit ? "Editar campanha" : "Criar campanha",
      field("name","Nome da campanha",edit ? state.name : "","required maxlength=90 autofocus") +
      area("description","Descrição",edit ? state.description : "") +
      select("roundMode","Controle padrão de combate",roundModes,state?.roundMode || "automatic") +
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
      tick("gmEdit","Permitir edição pelo mestre",true) +
      hint("A mesa terá uma cópia independente. Fichas públicas, inclusive suas anotações, ficam visíveis para os outros jogadores. Seu acesso fica salvo neste navegador."),
      async data => {
        const sheet = data.file.size ? importJSON(await data.file.text())[0] : agents[data.index];
        if (!sheet) throw Error("Escolha ou importe uma ficha.");
        sheet.inventory = restoreInventory(sheet);
        sheet.resources = (await calculateSheet(sheet,loadOf(sheet.inventory,sheet),"sheet")).resources;
        await send("join",{sheet,invite,player:data.player,private:!!data.private,gmEdit:!!data.gmEdit,initiative:initiativeProfile(sheet)});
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
  function writeNotice(player) {
    modal("Mensagem para " + player.name,
      area("text","Mensagem","","required maxlength=1500 rows=6 autofocus"),
      async data => {
        await send("send-notice", {recipient:player.id, text:data.text});
        notify("Mensagem enviada para " + player.name + ".");
      }, "Enviar mensagem");
  }
  function photoField(name, label) {
    return field(name, label, "", "type=file accept=image/jpeg,image/webp,image/png") +
      '<div class="campaign-photo-preview" hidden><img alt="Prévia da imagem">' +
      '<button class="ctl" type="button">Reenquadrar imagem</button></div>';
  }

  function bindPhotoField(name, purpose, original = "") {
    const input = form.elements[name];
    const preview = form.querySelector(".campaign-photo-preview");
    const image = preview.querySelector("img");
    const output = form.querySelector("output");
    let photo = original;
    function updatePreview() {
      preview.hidden = !photo;
      if (photo) image.src = photo;
    }
    async function adjust(source, control) {
      await run(async () => {
        output.textContent = "";
        const recropped = await editPhoto(source, purpose);
        if (!recropped) return;
        photo = recropped;
        if (form.elements.removeArt) form.elements.removeArt.checked = false;
        updatePreview();
      });
      if (dialog.open && control.isConnected) control.focus({ preventScroll:true });
    }
    input.onchange = () => {
      const source = input.files[0];
      input.value = "";
      if (source) adjust(source, input);
    };
    preview.querySelector("button").onclick = event => adjust(photo, event.currentTarget);
    updatePreview();
    return () => photo;
  }

  function changeCover() {
    modal("Capa da campanha", photoField("file", "Escolher imagem da capa") +
      (state.cover ? btn("no-cover","Remover capa") : ""), async () => {
        const cover = readPhoto();
        if (!cover) throw new Error("Escolha uma imagem para a capa.");
        await send("cover", {cover});
      });
    const readPhoto = bindPhotoField("file", "cover", state.cover);
  }
  function balances(a) {
    return `<div class="stats">${["PV","PE","SAN"].map(k=>`<span>${k} <b>${esc(a.current?.[k] ?? a.resources[k])}</b> / ${esc(a.resources[k])}</span>`).join("")}</div>`;
  }
  function sheetLink(a) {
    if (!a?.sheet) return "";
    if (!canEdit(a)) return btn("view","Ver ficha",a.id);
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
          (a.mine ? btn("sharing","Compartilhamento",a.id,"lock") + btn("export","Exportar",a.id) : "") +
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
        ["Inventário",entries(data.inventory)],["Condições",entries(data.conditions)],["Aparência",data.appearance],
        ["Personalidade",data.personality],["Perfil",[data.history,data.objective,data.notes].filter(Boolean).join("\n")]]
      .filter(([,v])=>v).map(([k,v])=>`<h3>${k}</h3>${hint(v)}`).join(""));
  }
  function pointFields() {
    return `<fieldset>${field("point","Ponto de interesse") + integer("dt","DT sugerida",15) +
      area("clues","Pistas complementares · uma por linha","","required") + btn("drop","Remover ponto")}</fieldset>`;
  }
  function createScene() {
    modal("Criar cena",field("name","Nome da cena") + select("kind","Tipo de cena",types) + '<div id="options"></div>',d=>{
      const data = {name:d.name,kind:d.kind};
      if (d.kind==="Combate") Object.assign(data,{tie:d.tie,roundMode:d.roundMode});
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
        select("roundMode","Controle deste combate",roundModes,state?.roundMode || "automatic") +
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
  const elements = ["Sangue","Morte","Conhecimento","Energia","Medo","NPC"];
  const normalize = text => text.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  const elementOf = t => elements.find(e=>t.Elemento===e || (!t.Elemento && t["Tipo e tamanho"]?.includes(e))) || "NPC";
  let browse, galleryEntries;

  function threatImage(u) {
    if (isThreatPhoto(u.photo)) return u.photo;
    const page = u.info?.["Página"];
    if ((state.portraits?.includes(page) ?? true) && bestiary.some(model => String(model.page) === page)) {
      return "../frontend/assets/bestiario/" + page + ".jpg";
    }
    return "";
  }

  function initiativePortrait(u, agent) {
    const photo = agent?.sheet?.photo;
    const src = u.info ? threatImage(u) : isThreatPhoto(photo) ? photo : "";
    return src ? `<img class="initiative-portrait" src="${esc(src)}" loading="lazy" alt="">` : "";
  }

  function threatBanner(u,buttons="") {
    const t=u.info, element=elementOf(t), src=threatImage(u);
    const portrait = src ? `<img loading="lazy" alt="" src="${esc(src)}">` : "";
    return `<div class="threat-banner" data-element="${element}"${isThreatPhoto(u.photo) ? ' data-custom-art' : ""}>
      <div class="portrait" aria-hidden="true">${portrait}</div>
      <div class="threat-name"><h3>${esc(u.name)}</h3>
        <b>VD: ${esc(t.VD)}</b><span>${esc(t["Tipo e tamanho"])}</span></div>
      ${buttons ? `<div class="threat-buttons" role="group" aria-label="${esc(u.name)}">${buttons}</div>` : ""}
    </div>`;
  }
  document.addEventListener("error", event => {
    if (event.target.matches?.(".portrait img, .initiative-portrait")) event.target.remove();
  }, true);

  function threatGallery(scene,restore=false) {
    openScene=scene;
    if (!restore) {
      browse={query:"",element:"",top:0};
      galleryEntries=threatTemplates.filter(u=>u.name);
      try {
        galleryEntries.push(...loadHomebrews("threat"));
      } catch (error) {
        browse.warning = error.message;
      }
    }
    const cards=galleryEntries.map((u,i)=>{
      const t=u.info, element=elementOf(t);
      const search=normalize([u.name,"VD "+t.VD,element,t["Tipo e tamanho"],t["Elementos secundários"], u.homebrew ? "Homebrews" : "",
        u.name==="Máscara do Desespero" ? "Magistrada" : ""].join(" "));
      return `<li data-vd="${esc(t.VD)}" data-filter="${element}" data-homebrew="${Boolean(u.homebrew)}" data-search="${esc(search)}">${threatBanner(u,
        btn("preview","Ficha",i) + btn("add-threat","Adicionar",i,"plus","add-threat"))}</li>`;
    }).join("");
    modal("Adicionar à cena",`<div class="bestiary">
      <div class="catalog-tools">
        <div class="catalog-query">${icon("search")}<input type="search" name="query" aria-label="Buscar ameaça" placeholder="Buscar" value="${esc(browse.query)}"></div>
        <select name="element" aria-label="Filtrar por elemento"><option value="">Todos</option>
          ${[...elements, "Homebrews"].map(e=>`<option ${e===browse.element?"selected":""}>${e}</option>`).join("")}</select>
        <div class="between"><span class="muted" role="status"></span>${btn("new-unit","Criar ficha personalizada","","plus","subtle")}</div>
        <a class="text-link" href="homebrews.html#threat" target="_blank" rel="noopener">Gerenciar homebrews ↗</a>
        ${browse.warning ? hint(browse.warning) : ""}
      </div>
      <ul class="catalog-list">${cards}</ul>
      <p class="catalog-empty" hidden>Nenhum resultado. Tente outro nome, VD ou elemento.</p>
    </div>`,null);
    const {query,element}=form.elements, list=form.querySelector(".catalog-list");
    function filter() {
      browse.query=query.value;
      browse.element=element.value;
      const terms=normalize(query.value.trim()).replace(/\bvd\s*:?\s*(?=\d)/g,"").split(/\s+/);
      let count=0;
      for (const item of list.children) {
        const matches=terms.every(term=>/^\d+$/.test(term)
          ? Number(item.dataset.vd)===Number(term)
          : item.dataset.search.includes(term));
        const categoryMatch = element.value === "Homebrews"
          ? item.dataset.homebrew === "true"
          : !element.value || item.dataset.filter === element.value;
        item.hidden = !matches || !categoryMatch;
        if (!item.hidden) count++;
      }
      form.querySelector(".catalog-tools span").textContent=count+(count===1?" ficha":" fichas");
      form.querySelector(".catalog-empty").hidden=!!count;
      list.scrollTop=0;
    }
    query.oninput=element.onchange=filter;
    filter();
    if (restore) {
      list.scrollTop=browse.top;
      list.querySelector(`[data-cmd="preview"][data-key="${browse.index}"]`)?.focus({preventScroll:true});
    }
  }

  async function addThreat(index) {
    const scene=openScene, u=galleryEntries[index];
    const names=values(scene.units).map(other=>other.name);
    let name=u.name;
    for (let n=2; names.includes(name); n++) name=u.name+" "+n;
    // O identificador do acervo local nunca identifica um participante da cena.
    await sceneCmd("threat", { ...u, id: "", name }, scene);
    if (scene.status==="planned") return handle("details",scene.id);
    notify(name+" entrou na cena.");
  }

  function threatForm(scene,key="",template=-1) {
    openScene = scene;
    const u = key ? scene.units[key] : galleryEntries?.[template] || threatTemplates.at(-1);
    const attrs=["Tipo e tamanho","VD","Defesa","FOR","INT","PRE","VIG"];
    const editable=Object.keys(u.info).filter(k=>!["Página","Iniciativa"].includes(k));
    modal(key ? "Editar ficha" : "Personalizar ficha",
      (key ? "" : btn("browse","Voltar ao catálogo","","arrow-left","subtle")) +
      field("name","Nome",u.name,"required maxlength=80") + (u.info.Iniciativa==="Manual" ? hint("Iniciativa definida pelo mestre.") : tick("enemy","Inimigo · iniciativa em grupo",u.enemy)) +
      grid(integer("hp","PV atuais",u.hp)+integer("max","PV máximos",u.max)+
        (u.info.Iniciativa==="Manual" ? "" : integer("agi","AGI",u.agi)+
          integer("dice","Iniciativa · dados",u.dice)+integer("bonus","Iniciativa · bônus",u.bonus)) +
        editable.filter(k=>attrs.includes(k)).map(k=>field(k,k,u.info[k],"maxlength=100")).join("")) +
      photoField("art", "Imagem personalizada") +
      (u.photo ? tick("removeArt","Remover imagem atual") : "") +
      hint("Separe as ações por linha. Escreva dados como 2d20+5 e 1d6+3 para habilitar os botões de rolagem.") +
      editable.filter(k=>!attrs.includes(k)).map(k=>["Ataques","Habilidades e ações","Condições e notas","Descrição"].includes(k) ?
        area(k,k,u.info[k],"maxlength=8000") : field(k,k,u.info[k],"maxlength=500")).join(""),
      async d => {
        const photo = d.removeArt ? "" : readPhoto();
        await sceneCmd("threat", { id:key, name:d.name, enemy:!!d.enemy, hp:+d.hp, max:+d.max,
          agi:+(d.agi ?? 0), dice:+(d.dice ?? 0), bonus:+(d.bonus ?? 0), photo,
          info:{...u.info,...Object.fromEntries(editable.map(k=>[k,d[k]]))} }, scene);
      }, key ? "Salvar ficha" : "Adicionar à cena");
    const readPhoto = bindPhotoField("art", "threat", u.photo);
  }

  function threatCard(scene,key,preview) {
    openScene = scene;
    const u = key ? scene.units[key] : galleryEntries[preview], t=u.info;
    const live = key && scene.status==="live", editable = key && scene.status!=="ended";
    const actions=[], {entries,senses}=threatSkills(u);
    const wounded = Number(t.Machucado) || Math.floor(u.max/2);
    const register = (label,roll) => actions.push({unit:key,label:label.slice(0,160),...roll})-1;
    function skill([name,value]) {
      const label=`<span>${esc(name)}</span><b>${esc(value)}</b>`;
      if (!live || !/^-?\d+d20([+-]\d+)?$/i.test(value) || t.Iniciativa==="Manual")
        return `<div class="skill-roll">${label}</div>`;
      const i=register(name,{formula:value.replace(/^-/,""),test:true,lowest:value.startsWith("-")});
      return `<button type="button" class="skill-roll" data-cmd="use" data-key="${i}">${label}${icon("d20")}</button>`;
    }
    function action(line,attack=false,usable=true) {
      let controls="";
      if (live) {
        for (const roll of threatRolls(line,attack)) {
          const label=roll.critical ? "Crítico · " : roll.attack ? "Atacar"+(roll.attempts>1?" ×"+roll.attempts:"")+" · " : "";
          controls+=btn("use",label+roll.formula,register((roll.critical?"Crítico · ":"")+line,roll),"d20");
        }
        if (usable && !attack) controls+=btn("use","Usar",register(line,{}),"check");
      }
      const [name,...detail]=line.split(" · ");
      const heading=attack && detail.length ? name+" · "+detail.shift() : name;
      return `<article><strong>${esc(heading)}</strong>${detail.length ? hint(detail.join(" · ")) : ""}${controls?row(controls):""}</article>`;
    }
    const sectionIf=(title,content)=>content ? `<section><h3>${esc(title)}</h3>${content}</section>` : "";
    const facts=items=>items.map(([k,v])=>v ? sectionIf(k,hint(v)) : "").join("");
    const lines=name=>(t[name] || "").split("\n").filter(Boolean);
    const stats=`<div class="attributes">${["AGI","FOR","INT","PRE","VIG"].map(k=>`<div>${k}<b>${esc(k==="AGI" ? (t.Iniciativa==="Manual"?"—":u.agi) : t[k])}</b></div>`).join("")}</div>
      <div class="defenses"><div>Defesa<b>${esc(t.Defesa)}</b></div><div>Deslocamento<b>${esc(t.Deslocamento)}</b></div></div>` +
      sectionIf("Perícias",entries.map(skill).join("")) +
      facts([["Sentidos",senses],...["Elementos secundários","Resistências","Imunidades","Vulnerabilidades","Condições e notas"].map(k=>[k,t[k]])]);
    const attacks=lines("Ataques"), powers=lines("Habilidades e ações");
    const combat=sectionIf("Presença perturbadora",t["Presença perturbadora"] ? action(t["Presença perturbadora"],false,false) : "") +
      sectionIf("Ataques",attacks.map(line=>action(line,true)).join("")) +
      (attacks.length ? hint("Crítico padrão 20/x2. Role o dano de cada acerto separadamente.") : "") +
      sectionIf("Habilidades e ações",powers.map(line=>action(line)).join("")) +
      (live ? field("formula","Rolagem adicional","","placeholder=2d6+3") + btn("custom","Rolar dados","","d20") : "");
    const description=hint(t["Descrição"] || "Esta ficha ainda não tem uma descrição.") +
      facts([["Elemento",t.Elemento],["Fonte",t["Página"] ? "Livro básico · pág. "+t["Página"] : ""],["Condições e notas",t["Condições e notas"]]]);
    const tabs=["Status","Combate","Descrição"];
    modal(key ? "Ficha da cena" : "Prévia da ficha",`<div class="threat-sheet" data-element="${elementOf(t)}">
      ${threatBanner(u)}
      <div class="hp-bar" style="--health:${100*u.hp/u.max}%">${u.hp} / ${u.max} PV${u.hp<=wounded?" · Machucado":""}</div>
      ${editable?`<div class="hp-editor">${integer("hp","Atualizar PV",u.hp)}<button class="ctl light">Salvar PV</button>${btn("edit-unit","Editar ficha",key,"pencil")}</div>`:""}
      <div class="threat-tabs">${tabs.map((name,i)=>btn("unit-tab",name,i)).join("")}</div>
      <div class="sheet-scroll">${[stats,combat||hint("Sem ações registradas."),description].map((body,i)=>`<div class="unit-page" aria-label="${tabs[i]}" hidden>${body}</div>`).join("")}</div>
      ${key ? "" : `<div class="threat-footer">${btn("browse","Voltar","","arrow-left","subtle")}${btn("adapt","Personalizar",preview)}${btn("add-threat","Adicionar",preview,"plus","add-threat")}</div>`}
    </div>`,editable ? d=>sceneCmd("threat",{...u,id:key,hp:+d.hp},openScene) : null,null);
    form.rolls = actions;
    form.unit = key;
    switchUnitTab(0);
  }
  function switchUnitTab(index) {
    form.querySelectorAll(".threat-tabs button").forEach((button,i)=>button.setAttribute("aria-pressed",i===index));
    form.querySelectorAll(".unit-page").forEach((page,i)=>page.hidden=i!==index);
    form.querySelector(".sheet-scroll").scrollTop=0;
  }
  function combat(s) {
    const manual = s.roundMode === "manual";
    const gm=state.gm, live=s.status==="live";
    const missing=values(state.agents).filter(a=>!s.units[a.id]);
    const items=s.order.map(k=>{
      const u=s.units[k], a=state.agents[k], current=k===s.current;
      const canRoll = live && (gm || a?.mine) && (u.value==null || (!s.round && gm));
      const buttons=(a ? sheetLink(a) : gm ? btn("unit","Ficha",k) : "") +
        (gm && manual && live && s.round && !s.paused && !current ? btn("manual-turn","Dar a vez",k) : "") +
        (canRoll ? btn("initiative",u.value==null?"Iniciativa":"Corrigir",k,"d20") : "") +
        (gm && live && !s.round ? btn("surprise",u.first===2 ? "Remover surpresa" : "Surpreendido",k) : "") +
        (gm && live && u.waiting ? btn("resume","Agir agora",k) : "") +
        (gm && live ? btn("exclude","Remover",k,"","subtle") : "");
      return `<article class="fighter ${current ? "acting" : ""}"><div class="identity"><b class="score">${u.value ?? "–"}</b>${initiativePortrait(u,a)}<div>
        <h3>${esc(u.name)}</h3>${hint([current && "Vez de agir",u.first>Math.max(1,s.round) && "A partir da rodada "+u.first,
          u.info?.Iniciativa==="Manual" && u.value==null && "Informe a iniciativa manualmente",u.waiting && "Aguardando",s.done?.includes(k) && "Já agiu",u.info && u.hp+"/"+u.max+" PV"].filter(Boolean).join(" · "))}</div></div>${row(buttons)}</article>`;
    }).join("");
    return (live ? `<div class="callout"><h3>${s.round ? "Rodada "+s.round+" · "+(s.paused ? "Em pausa" : esc(s.units[s.current]?.name || "Aguardando avanço")) : "Iniciativa"}</h3>
      ${manual ? hint("Controle manual · o mestre escolhe os turnos e acompanha os efeitos na mesa.") :
        !s.round ? hint("Role pelo sistema ou informe o total. Inimigos usam um teste conjunto com o menor bônus.") : ""}
      ${gm ? row(s.round ? btn("pause",s.paused?"Retomar":"Pausar") + (s.paused ? "" :
        (manual ? btn("manual-round","Nova rodada","","arrow-right","light") :
          (s.current ? btn("delay","Atrasar turno") : "") + btn("next","Avançar","","arrow-right","light"))) +
        (s.canUndoTurn ? btn("turn-undo","Desfazer avanço") : "") :
        (!manual ? btn("rollAll","Rolar pendentes","","d20") : "") +
        btn("begin","Começar rodadas","","arrow-right","light") + (s.canUndoTurn ? btn("turn-undo","Desfazer avanço") : "")) : ""}</div>` : "") +
      (items || hint("Nenhum participante na cena.")) +
      (gm && s.status!=="ended" ? row(btn("threat","Adicionar criatura ou NPC",s.id,"plus") +
        (live && missing.length ? btn("include","Incluir agente") : "")) : "");
  }

  function sceneContent(s) {
    return s.kind==="Combate" ? combat(s) : s.kind==="Investigação" ? investigate(s) : restPanel(s);
  }
  const testStatus = {
    open: "Em andamento", success: "Sucesso", failure: "Falha total", cancelled: "Encerrado",
  };

  function testsPanel(s) {
    const tests = values(s.tests || {});
    const cards = tests.map(test => {
      const remaining = test.participants.filter(key => !test.done.includes(key)).length;
      const dt = test.dt + (test.rising ? test.rolls.length * 2 : 0);
      return `<article><h3>${esc(test.name)}</h3>
        ${hint(testStatus[test.status] + " · " + test.success + "/" + test.goal + " sucessos · " + test.failures + "/3 falhas")}
        ${test.status === "open" ? hint("Rodada do teste " + test.round + " · DT " + dt + (test.skill ? " · " + test.skill : " · Perícias abertas")) : ""}
        ${test.rolls.length ? `<details><summary>Resultados</summary>${test.rolls.map(roll =>
          hint("Rodada " + roll.round + " · " + roll.name + " · " + roll.skill + " · " + roll.total +
            " vs. DT " + roll.dt + " · " + (roll.success ? "Sucesso" : "Falha"))).join("")}</details>` : ""}
        ${test.status === "open" ? row(
          (remaining ? btn("extended-roll-form","Registrar teste",test.id,"d20") : "") +
          (remaining > 1 ? btn("extended-aid-form","Registrar ajuda",test.id) : "") +
          (test.done.length ? btn("extended-next","Avançar rodada do teste",test.id) : "") +
          btn("extended-end","Encerrar",test.id,"","subtle")) : ""}</article>`;
    }).join("");
    return section("Testes estendidos",cards || hint("Nenhum teste estendido nesta cena."),btn("extended-form","Novo teste","","plus"));
  }

  function createExtended(s) {
    const agents = values(state.agents);
    if (!agents.length) return notify("Adicione pelo menos um agente para criar o teste.");
    modal("Novo teste estendido",field("name","Tarefa") +
      grid(integer("dt","DT inicial",15) + select("goal","Complexidade",[[3,"Baixa · 3 sucessos"],[5,"Média · 5 sucessos"],[7,"Alta · 7 sucessos"]],5)) +
      field("skill","Atributo ou perícia fixos","","maxlength=90 placeholder=Opcional") +
      hint("Deixe em branco para um teste aberto, com uma perícia diferente a cada tentativa. Três falhas encerram a tarefa.") +
      tick("rising","Aumentar a DT em 2 após cada teste") +
      integer("penalty","Penalidade numérica acumulada por falha",0) +
      '<fieldset><legend>Participantes</legend>' + agents.map(a => tick("participant-" + a.id,a.name,true)).join("") + "</fieldset>",
      d => sceneCmd("extended-add", {name:d.name, dt:+d.dt, goal:+d.goal, skill:d.skill, rising:!!d.rising,
        penalty:+d.penalty, participants:agents.filter(a => d["participant-" + a.id]).map(a => a.id)},s));
  }

  function recordExtended(s, key) {
    const t = s.tests[key];
    const available = t.participants.filter(id => !t.done.includes(id));
    const dt = t.dt + (t.rising ? 2 * t.rolls.length : 0);
    if (!available.length) return notify("Avance a rodada deste teste.");
    modal("Registrar teste · " + t.name,
      hint("DT " + dt + (t.penalty && t.failures ? " · Penalidade acumulada de −" + t.penalty * t.failures : "")) +
      select("unit","Agente",available.map(id => [id,state.agents[id].name]),available[0]) +
      (t.skill ? hint(t.skill) : field("skill","Perícia","","required maxlength=90")) +
      grid(integer("value","Total do teste") + integer("help","Bônus extra de ajuda",0)) +
      hint("A ajuda registrada nesta rodada é incluída automaticamente.") +
      select("outcome","Resultado", [["normal","Comparar com a DT"],["success","Sucesso automático"],["failure","Falha automática"]], "normal"),
      d => sceneCmd("extended-roll", {test:key, unit:d.unit, skill:d.skill, value:+d.value, help:+d.help, outcome:d.outcome},s), "Registrar");
  }

  function aidExtended(s, key) {
    const t = s.tests[key];
    const options = t.participants.filter(id => !t.done.includes(id)).map(id => [id,state.agents[id].name]);
    modal("Registrar ajuda · " + t.name,
      hint("DT 10. O teste concede +1 ao aliado a cada 10 pontos no resultado. A perícia usada para ajudar fica indisponível neste teste estendido.") +
      select("unit","Quem ajuda", options, options[0][0]) +
      select("target","Quem recebe a ajuda", options, options[1][0]) +
      field("skill","Perícia usada para ajudar","","required maxlength=90") + integer("value","Total do teste de ajuda"),
      d => sceneCmd("extended-aid", {test:key, unit:d.unit, target:d.target, skill:d.skill, value:+d.value},s),"Registrar ajuda");
  }

  function effectsPanel(s) {
    const entries = state.effects || [];
    const cards = entries.map(effect => {
      const own = state.agents[effect.unit]?.mine;
      const canManage = state.gm || own;
      const canSustain = (own || (state.gm && state.agents[effect.unit]?.gmEdit !== false)) &&
        effect.due && s?.current === effect.unit && !s.paused;
      return `<article><h3>${esc(effect.name)}</h3>${hint([effect.actor,effect.target && "Alvo " + effect.target,
        campaignEffectDuration(effect)].filter(Boolean).join(" · "))}${effect.notes ? hint(effect.notes) : ""}
        ${row((canSustain ? btn("effect-sustain","Sustentar · 1 PE",effect.id) : "") +
          (canManage ? btn("effect-end","Encerrar efeito",effect.id,"","subtle") : ""))}</article>`;
    }).join("");
    if (!state.gm && !entries.length) return "";
    const add = state.gm && s && s.kind !== "Interlúdio" ? btn("effect-form","Registrar efeito","","plus") : "";
    return section("Efeitos em andamento", cards || hint("Nenhum efeito registrado."), add);
  }

  function effectForm(s) {
    const units = s.kind === "Combate" ? Object.entries(s.units).map(([id,u]) => [id,u.name]) :
      values(state.agents).map(a => [a.id,a.name]);
    const durations = [["scene","Até o fim da cena"],["manual","Encerramento manual"]];
    if (s.round && s.roundMode !== "manual") durations.push(["round-end","Até o fim da rodada atual"]);
    if (s.kind === "Combate" && s.round && s.roundMode !== "manual") durations.push(
      ["rounds","Rodadas · início do turno do participante"], ["turn-end","Fim deste turno"],
      ["next-end","Fim do próximo turno do participante"], ["sustain","Sustentado · 1 PE por turno"]);
    modal("Registrar efeito",field("name","Habilidade, ritual ou condição","","required maxlength=120") +
      select("unit","Participante de referência",[["","Sem participante"],...units],s.current || "") +
      field("target","Alvo ou área","","maxlength=160") +
      select("kind","Duração",durations,"scene") + grid(integer("rounds","Quantidade de rodadas",1)) +
      area("notes","Efeito e lembretes","","maxlength=600") + tick("public","Mostrar aos jogadores"),
      d => send("effect-add",{...d,rounds:+d.rounds,public:!!d.public}),"Registrar");
    const update = () => { form.elements.rounds.closest("label").hidden = form.elements.kind.value !== "rounds"; };
    form.elements.kind.onchange = update;
    update();
  }

  function scenesPanel() {
    const scenes = values(state.scenes);
    const planned = scenes.filter(scene => scene.status === "planned");
    return section("Cenas",scenes.map(s=>{
      const live=s.status==="live", ready=s.status==="planned";
      const index = planned.indexOf(s);
      const orderControls = state.gm && ready ?
        (index > 0 ? btn("scene-earlier","Subir",s.id,"","subtle") : "") +
        (index < planned.length-1 ? btn("scene-later","Descer",s.id,"","subtle") : "") : "";
      return `<article class="between"><div class="identity">${symbol(s.kind)}<div><h3>${esc(s.name)}</h3>
        ${hint(s.kind+" · "+(live?"Em andamento":ready?"Planejada":"Encerrada"))}</div></div>${row(
          (!live && (!ready || state.gm) ? btn("details","Ver cena",s.id) : "") +
          (state.gm && ready && !state.active ? btn("start","Iniciar",s.id) : "") + orderControls)}</article>`;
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
    showNotices(c);
    const players=section("Jogadores",c.members.map(p=>`<article class="between"><div><h3>${esc(p.name)}</h3>
      ${hint(p.id===c.master?"Mestre":"Jogador")}</div>${gm && p.id !== c.master ? btn("write-notice","Enviar mensagem",p.id) : ""}</article>`).join(""));
    const log = shield ? section("Registro da mesa",'<div class="log">'+(c.log.map(([time,txt])=>`<article><time>${new Date(time*1000).toLocaleTimeString("pt-BR")}</time> ${esc(txt)}</article>`).join("") || hint("As rolagens das fichas da campanha aparecerão aqui."))+"</div>") : "";
    const notes = shield ? section("Anotações",hint(c.notes||"Visíveis apenas para o mestre."),btn("notes","Editar","","pencil")) : "";
    const controls=gm ? row((shield ? btn("notes","Anotações","","pencil") :
      btn("cover",c.cover?"Alterar capa":"Adicionar capa","","camera")+btn("invite","Convidar jogadores","","share")+
      btn("edit","Editar campanha","","pencil"))+btn("new-scene","Criar cena","","plus")) : "";
    const current=s ? `<section class="panel live"><small>${esc(s.kind)} · Em andamento</small>${title(s.name,gm ? btn("finish","Encerrar cena","","","danger") : "")}${sceneContent(s)}</section>` : "";
    const timing = effectsPanel(s);
    const tests = gm && s && s.kind !== "Interlúdio" ? testsPanel(s) : "";
    root.innerHTML=header+hero+controls+`<div class="columns"><div>${current}${tests}${shield?agentsPanel():scenesPanel()}${shield ? scenesPanel() : agentsPanel()}</div>
      <aside>${timing}${log}${notes}${players}${shield && !s ? btn("mission","Finalizar missão") : ""}</aside></div>`;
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
      case "write-notice": return writeNotice(state.members.find(player => player.id === k));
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
      case "sharing": return modal("Compartilhamento da ficha",
        tick("private","Ficha privada · somente você e o mestre visualizam",a.private) +
        tick("gmEdit","Permitir que o mestre edite a ficha",a.gmEdit !== false),
        data => send("sharing", { id:k, private:!!data.private, gmEdit:!!data.gmEdit }));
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
      case "scene-earlier": case "scene-later":
        return sceneCmd("scene-order",{offset:cmd === "scene-earlier" ? -1 : 1},s);
      case "extended-form": return createExtended(s);
      case "extended-roll-form": return recordExtended(s,k);
      case "extended-aid-form": return aidExtended(s,k);
      case "extended-next": case "extended-end": return sceneCmd(cmd,{test:k},s);
      case "effect-form": return effectForm(s);
      case "effect-sustain": case "effect-end": return send(cmd,{effect:k});
      case "finish": return finish();
      case "plan": return plan(k);
      case "search": return search(k);
      case "threat": return threatGallery(s);
      case "browse": return threatGallery(openScene,true);
      case "new-unit": return threatForm(openScene);
      case "adapt": return threatForm(openScene,"",+k);
      case "preview":
        browse.index=+k;
        browse.top=form.querySelector(".catalog-list").scrollTop;
        return threatCard(openScene,"",+k);
      case "add-threat": return addThreat(+k);
      case "unit-tab": return switchUnitTab(+k);
      case "unit": return threatCard(dialog.open && openScene ? openScene : s,k);
      case "edit-unit": return threatForm(openScene,k);
      case "use": case "custom": {
        const action=cmd==="use" ? form.rolls[k] : {unit:form.unit,label:"Rolagem adicional",formula:form.elements.formula.value};
        await send("use",{scene:openScene.id,step:openScene.step,...action},true);
        openScene=active();
        if (dialog.open) notify(state.log[0][1]);
        return;
      }
      case "include": return modal("Incluir agente",select("unit","Agente",values(state.agents).filter(a=>!s.units[a.id]).map(a=>[a.id,a.name])) +
        hint("Quem chega após o início das rodadas age na rodada seguinte."),d=>sceneCmd("include",d));
      case "exclude": if (confirm("Retirar "+s.units[k].name+" desta cena?")) return sceneCmd(cmd,{unit:k}); return;
      case "initiative": return modal("Iniciativa · "+s.units[k].name,integer("value","Total informado",s.units[k].value ?? "")+
        (s.units[k].info?.Iniciativa==="Manual" ? hint("Esta ameaça não faz testes. Escolha quando ela age.") : btn("automatic","Rolar pelo sistema",k,"d20")),d=>sceneCmd("initiative",{unit:k,value:+d.value}),"Registrar total");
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
    if (document.hidden || busy || !state || state.guest || !id || (dialog.open && state.gm)) return;
    try {
      const newer=await campaignRequest(id,null,"",state.version);
      if (newer) showNotices(newer);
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
