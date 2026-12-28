# CINCO

<img src="frontend/assets/selo-comunidade.png" width="18%" alt="Selo da Licença da Comunidade de Ordem Paranormal">

**Este é um conteúdo não oficial, publicado sob a [Licença da Comunidade de Ordem Paranormal](https://ordemparanormal.com.br/licenca).**

**Contém material gerado por inteligência artificial.** O site não executa IA durante o jogo.

**Aviso de conteúdo** — As descrições de habilidades e rituais incluem temas de terror, violência e sangue.

Biblioteca de fichas para quem joga **Ordem Paranormal RPG**. Crie um agente, encontre uma ficha pelo nome ou pela origem e compartilhe um resumo com a mesa.

O nome CINCO faz referência aos cinco elementos, aos cinco atributos e aos 5% de NEX.

## Testes no GitHub Pages

Em **Settings → Pages**, selecione **Deploy from a branch → main → / (root)** e salve. Após a publicação, acesse [CINCO no GitHub Pages](https://trvzera.github.io/cincoOrdemParanormal/). O arquivo `.nojekyll` mantém a versão estática com caminhos relativos. O navegador calcula a ficha em JavaScript, sem precisar de Python.

No Pages, a biblioteca é local e a área de campanhas exige um servidor Flask separado. Use o mesmo navegador e endereço para reencontrar as fichas. As bibliotecas do Pages e de cada servidor local são independentes. Compartilhar o endereço do site não compartilha os personagens.

## Primeiros passos

O site usa HTML, CSS e JavaScript. O backend local usa Python 3 e Flask para calcular os valores de agentes de NEX 5% a 99%. Para iniciar na raiz do projeto, execute os comandos abaixo.

```sh
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install -r requirements.txt
python3 -m backend.app
```

Também é possível executar `python3 backend/app.py` ou abrir `backend/app.py` pelo botão de executar do editor, usando o mesmo interpretador da instalação. Escolha uma forma de iniciar por vez. Para encerrar o servidor no terminal, pressione **Ctrl+C**.

Abra [http://127.0.0.1:5050](http://127.0.0.1:5050). O servidor atende somente o computador local. O endpoint `POST /api/calcular` recebe classe, origem do livro, NEX, atributos, proteções e espaços ocupados. A biblioteca continua no navegador. Entrar em uma campanha envia uma cópia da ficha ao servidor da mesa.

Também é possível iniciar o Live Server do VS Code em `index.html`. Nesse modo, os cálculos são feitos em JavaScript. **Cada porta tem uma biblioteca separada.** Se você já tem fichas na porta 5500, continue usando esse endereço para acessá-las.

## Campanhas e escudo do mestre

1. Abra [Campanhas no Flask local](http://127.0.0.1:5050/pages/campanhas.html). Crie a mesa com seu nome, o título e a descrição. A capa é opcional. Depois de escolher a imagem, ajuste o zoom e arraste para enquadrá-la. Use **Usar recorte** e depois **Salvar**.
2. Em **Convidar jogadores**, copie o link. Quem o receber poderá entrar com um agente da própria biblioteca ou importar o JSON individual do CINCO. Renovar o link preserva quem já entrou.
3. Na campanha, abra **Criar cena**. Prepare quantas quiser e inicie uma por vez. O **Escudo do mestre** reúne o registro das últimas 200 ações e rolagens, as fichas, as cenas e as notas privadas.
4. Use **Abrir ficha** na mesa para editar a cópia compartilhada. A ficha original da biblioteca local continua independente. Use **Exportar** na campanha para levar uma cópia atualizada para outro endereço.

**Acesso.** O navegador recebe um identificador em cookie HttpOnly com duração de um ano. A função de mestre pertence ao navegador que criou a mesa. Ainda não há conta nem recuperação de acesso se o cookie for apagado. Para simular vários jogadores no mesmo computador, use perfis de navegador diferentes. Fichas públicas podem ser consultadas pelos colegas. Privar uma ficha mantém o acesso do dono e do mestre. Ocultar um agente também remove seu nome da lista dos demais e da ordem do combate.

**Mensagens do mestre.** Em **Jogadores**, clique em **Enviar mensagem** ao lado do destinatário. A mensagem aparece na campanha ou na ficha compartilhada do jogador. Ela fica pendente até que ele confirme em **Entendi**, inclusive se estiver fora da mesa quando for enviada.

**Hospedagem.** O endereço 127.0.0.1 funciona apenas no próprio computador. Para convidar outros dispositivos, hospede o aplicativo Flask com um servidor WSGI em um endereço HTTPS acessível ao grupo, com armazenamento persistente. Abra o endereço compartilhado antes de criar a mesa. O GitHub Pages e o Live Server só atendem a parte estática. O banco SQLite padrão fica em `instance/cinco.sqlite3`. Use a variável `CINCO_DB` para definir um arquivo fora da pasta pública e inclua o banco nos backups. Evite servir o diretório do banco por um servidor estático.

Se o banco já estiver em `backend/instance/cinco.sqlite3` e não houver um banco em `instance/`, o CINCO continuará usando o arquivo existente em todos os modos de inicialização.

Para hospedar em Linux, use a raiz do repositório como diretório de trabalho. Configure a instalação e a inicialização com os comandos abaixo, nessa ordem.

```sh
python3 -m pip install -r requirements.txt
gunicorn --bind "0.0.0.0:${PORT:-5050}" backend.app:app
```

Se a hospedagem apagar os arquivos a cada implantação, monte um volume persistente e defina `CINCO_DB` com o caminho do banco nesse volume, por exemplo `/data/cinco.sqlite3`. Abra `/pages/campanhas.html` no domínio do serviço.

### Cenas

O mestre pode definir o controle padrão de combate da campanha e alterar esse modo ao criar uma cena. No modo manual, escolhe quem age e quando começa a próxima rodada. No automático, a iniciativa organiza a sequência e o sistema acompanha duração e PE. Use **Subir** e **Descer** para reordenar cenas planejadas e **Desfazer avanço** para voltar a um turno ou uma rodada imediatamente após avançar.

- **Investigação** (págs. 79–81). A pista básica aparece na abertura. Defina pontos de interesse, uma DT inicial por ponto e uma pista por linha. Registre a abordagem e o total de cada agente. O mestre pode ajustar a DT e escolher qual pista o sucesso libera. Facilitar dá +2 na próxima busca dos aliados, sem acumular. A urgência limita as rodadas e pode cair a cada três falhas. O prazo esgotado bloqueia novas ações até o mestre encerrar a cena.
- **Combate** (págs. 82–83 e 87). Os jogadores e o mestre podem informar totais ou rolar. Os inimigos iniciais compartilham um teste com o menor bônus. Escolha o desempate do livro por nova rolagem ou a variante por Agilidade e sorte. Quem entra depois do início das rodadas age a partir da próxima. Para atrasar, informe uma iniciativa menor ou deixe o valor vazio para aguardar. O limite é o negativo do bônus de Iniciativa. A nova posição vale até o fim do combate. O mestre pode pausar, avançar ou encerrar, inclusive sem participantes.
- **Duração e PE** (págs. 23, 33, 88 e 120). Abra **Efeitos em andamento** no Escudo para registrar efeitos de habilidades, ameaças e outros acontecimentos. Conjurações com duração entram na lista pela ficha compartilhada. O avanço do mestre controla o fim de turnos, rodadas e cenas, o gasto acumulado de PE e as marcações de Morrendo e Enlouquecendo. Pague 1 PE no início do turno do conjurador em **Sustentar**, na ficha ou na campanha. O efeito termina ao avançar sem o pagamento. Períodos em minutos, horas ou dias e efeitos permanentes têm encerramento manual.
- **Testes estendidos** (págs. 76–78). No Escudo, crie um teste aberto ou com perícia ou atributo fixo. Defina DT, participantes e complexidade. Registre os totais ou a ajuda de cada agente na rodada do teste. A tarefa acaba ao atingir 3, 5 ou 7 sucessos ou ao acumular três falhas. O mestre pode usar DT crescente, penalidade cumulativa e consequências narrativas.
- **Ameaças** (págs. 178–179 e 182–284). Em **Ver cena** ou durante o combate, abra **Adicionar criatura ou NPC**. Busque por nome, VD ou elemento. Há 49 fichas de criaturas e relíquias do livro básico, o Empecilho, três NPCs e uma ficha em branco. Use **Ficha** para consultar e personalizar ou **Adicionar** para inserir uma cópia independente. Para a Anomalia, o mestre indica a iniciativa manualmente. Os testes de ataque repetidos rolam juntos. Após conferir a Defesa, clique no dano normal ou crítico por acerto. Resistências, efeitos narrativos e a aplicação do dano no alvo ficam a cargo do mestre. Para NPCs que usam uma ficha de agente, o mestre também pode adicionar um agente próprio.
- **Interlúdio** (págs. 90 e 92–93). Cada agente pode escolher até duas ações. O mestre define as condições, os pratos disponíveis e as DTs de revisão, além de poder atribuir as escolhas. A prévia considera as refeições e as decisões do grupo. O encerramento aplica os benefícios uma vez. Para manutenção, registre os PV máximos e marque 0 PV no item pelo inventário da campanha. Leitura e exercício permitem gastar +1d6 nos testes da ficha. **Finalizar missão** limpa as reservas.

### Retratos locais do bestiário

Sem retratos, os cards usam os símbolos dos elementos. No macOS, para gerar as 49 miniaturas a partir da sua cópia do PDF de maio de 2026, execute na raiz do projeto e atualize a página da campanha.

```sh
swift scripts/retratos.swift "/caminho/para/LIVROREGRAS(MAIO-26).pdf"
```

As miniaturas ficam em `frontend/assets/bestiario/`, fora do Git. O Flask serve essa pasta mesmo quando o Git a ignora. Para uma implantação pública, use uma cópia limpa do repositório, sem o PDF e sem as miniaturas extraídas.

## Organização

| Caminho | Conteúdo |
| --- | --- |
| `index.html` e `pages/` | Biblioteca, criação e ficha do agente |
| `frontend/assets/` e `frontend/css/` | Ilustrações, ícones, licença e estilos |
| `frontend/js/` | Biblioteca, criador, ficha, regras e funções compartilhadas |
| `backend/` | Servidor Flask, cálculos e dependências |
| `tests/` | Testes JavaScript e Python |

## Como usar

A biblioteca começa vazia. Fichas antigas personalizadas e fotos enviadas continuam no armazenamento local.

1. Selecione **Nova ficha** para começar um agente com **NEX 5%**. Clique no card de um agente existente para abrir sua ficha.
2. Use **⌘ K** no Mac ou **Ctrl K** nos demais sistemas para buscar por nome, classe, origem ou NEX. A busca ignora acentos.
3. Alterne entre grade e lista. Nos seletores, use as setas para mudar de opção ou **Home** e **End** para ir aos extremos.
4. Abra **•••** em uma ficha para fixar, duplicar, compartilhar ou excluir. As fichas fixadas aparecem no topo da grade ou lista, na barra lateral e no menu do celular.

## Criação de agente

| Etapa | Escolhas |
| --- | --- |
| Classe | Abra os cards para comparar Combatente, Especialista e Ocultista. Consulte a visão geral, as características e a tabela de progressão do NEX 5% ao 99%. |
| Origem | Busque entre 33 origens do livro e dos marca-páginas ou abra **Homebrews** para criar e reutilizar origens da mesa. |
| Atributos | Toque no círculo ou use as setas do teclado para distribuir quatro pontos entre cinco atributos. Todos começam em 1 e podem chegar a 3. Zerar um único atributo libera mais um ponto. |
| Perfil | Só o nome é obrigatório. Aparência, personalidade, história e objetivo são opcionais. |

Abra um card de classe ou expanda uma origem para conferir os detalhes. Clique em **+** para escolher e avançar. Em **Amnésico**, indique também as duas perícias escolhidas pelo mestre. Em **Homebrews → Nova origem**, preencha o nome, duas perícias distintas e uma habilidade. **Salvar e usar** guarda a origem e avança para os atributos.

As etapas disponíveis ficam em azul e a atual fica destacada em branco. As etapas cinza ficam bloqueadas até o preenchimento dos requisitos. Use a barra superior para navegar sem perder respostas. **Voltar** na primeira pergunta retorna à biblioteca. Selecione **Criar ficha** para salvar e abrir o agente.

## Ficha do agente

Em telas largas há três colunas com rolagem independente. Em tablets, alterne entre **Agente**, **Perícias** e **Detalhes**. No celular, a barra inferior dá acesso a **Agente**, **Perícias**, **Combate**, **Itens** e **Perfil**. Em Combate, as abas logo acima da barra inferior alternam entre **Ataques**, **Habilidades** e **Rituais**. Fora de **Agente**, os valores atuais de PV, SAN e PE aparecem abaixo do nome. O perfil mostra a data e a hora local de criação quando registradas.

### Agente

- Clique no espaço ao lado do nome para enviar ou trocar um retrato. A biblioteca exibe a mesma foto em cores nos cards, na lista e nas fichas fixadas. Arraste a imagem na prévia, ajuste o zoom e clique em **Usar recorte**. A ficha guarda uma cópia quadrada de até 480 pixels. Na engrenagem, você pode reenquadrar ou remover o retrato.
- Em **Configurações da ficha**, **Desabilitar restrições de ficha** libera a distribuição de atributos, os graus, os limites de carga, categoria e mãos, e as escolhas dos catálogos para aquele agente. Ao reativar as regras, os graus excedentes podem ficar suspensos. Valores além dos limites da API são calculados localmente.
- Em **Ajustes**, defina as **Preferências da conta** neste navegador. As fichas usam esses padrões até você editar a preferência na própria ficha. Use **Usar padrões da conta** para voltar a seguir todos os padrões.

- Clique em um atributo para rolar. O lápis amplia o diagrama e desfoca o restante da ficha. Ajuste os valores nos círculos com **−** e **+** ou com as setas do teclado. Na ficha pronta, o intervalo é de 0 a 5 e o editor informa o total previsto para o NEX atual.
- Escolha o **NEX** no menu suspenso. A ficha recalcula PV, Sanidade, PE e o limite de PE por turno, preservando os pontos gastos até o mínimo de zero.
- Em **Vida** e **Sanidade**, edite o atual à esquerda da barra e o máximo à direita. Alterar o máximo mantém o saldo atual, inclusive pontos extras. A diferença em relação ao máximo calculado acompanha as mudanças de NEX e de atributos.
- As setas simples ajustam um ponto e as duplas ajustam cinco. Clique no valor central para digitar. A recuperação para no máximo se o valor estiver abaixo dele. A partir do máximo, as setas somam pontos extras. Cada caixa escurece quando resta metade ou menos do máximo.
- A Esquiva começa com o valor da Defesa e soma o bônus total de Reflexos, inclusive o valor da coluna Extra. O Bloqueio sempre mostra o bônus de Fortitude, incluindo Extra, com mínimo de zero. Para bloquear é preciso treinamento. O ícone de escudo abre o inventário.

### Progressão de NEX

- Escolha sua trilha em NEX 10%. A ficha adiciona as habilidades seguintes em 40%, 65% e 99%, inclusive quando você avança vários níveis de uma vez. A habilidade recebida por Versatilidade não muda a trilha principal. Se a trilha estiver indefinida ou faltar um pré-requisito, revise a escolha no guia.
- Depois de aumentar o NEX, use **Fazer progressão** para revisar os avanços em ordem. De 5% a 20%, por exemplo, o guia passa por 10%, 15% e 20%. As escolhas de cada etapa usam os requisitos daquele nível.
- Feche a janela para continuar depois. **Fazer manualmente** pula uma etapa e **Ignorar** dispensa o aviso inteiro. A engrenagem oferece **Desativar orientações de progressão**, uma preferência independente das restrições de regras.
- **Transcender** desconta a Sanidade do avanço e abre a escolha de poder paranormal. **Aprender Ritual** leva ao catálogo. Os custos de uso durante a partida continuam sob controle da mesa.

### Efeitos e rodadas

- Abaixo da Defesa, use **Gerenciar efeitos**. Passe o mouse, toque ou use o teclado sobre um efeito para consultar as consequências. Use o × para removê-lo. Condições derivadas acompanham a condição principal.
- Os modificadores de Defesa, deslocamento e dados são aplicados na ficha. Efeitos condicionais, ações permitidas e danos por turno dependem da cena. Confira os avisos antes de agir.
- Com 0 PV ou 0 SAN, marque os inícios de turno na própria caixa. A terceira marca mostra **Morto** ou **Insano** sem bloquear a ficha. **Curar** restaura 1 ponto e preserva as marcas anteriores. Toque em cada marca para desfazer a contagem ou limpar os marcadores ao iniciar outra cena.

### Perícias e testes

- Para copiar uma ficha à mão, clique em **Preencher manualmente** nas escolhas iniciais. O CINCO pula a etapa sem salvar as seleções ainda não confirmadas. A opção vale só para a ficha aberta e mantém as regras da mesa. Retome em **Perícias → Concluir escolhas** quando quiser.
- Na primeira abertura, escolha as perícias da classe e, para especialista, as duas especialidades de Perito. Para ocultista, a etapa seguinte abre o catálogo. Escolha três rituais de 1º círculo e confirme. Se interromper o processo, use **Concluir escolhas** na aba Perícias. Depois, ajuste o grau na própria linha. Verde indica treinado, azul indica veterano e laranja indica expert. A coluna **Extra** aceita bônus ou penalidades.
- Em NEX 35% e 70%, o combatente recebe 2 + Intelecto avanços por marco, o especialista recebe 5 + Intelecto e o ocultista recebe 3 + Intelecto. O grau veterano (+10) exige pelo menos 35% e expert (+15) exige 70%.
- Adicione **Treinamento em Perícia** em **Habilidades** e marque os níveis em que adquiriu o poder. Cada escolha dá um grau a duas perícias distintas. A opção de 50% usa Versatilidade. Reduzir o NEX ou o Intelecto suspende os graus excedentes sem apagar as escolhas.
- Clique no nome da perícia para consultar a regra ou no d20 para rolar. O teste usa o maior de um d20 por ponto do atributo. Com atributo zero, usa o menor de dois d20. Cada teste toca uma de quatro gravações de dados. Críticos e falhas têm quatro efeitos cada. Cada grupo evita repetir o último som e uma nova rolagem interrompe a anterior. No celular, o resultado aparece logo acima da navegação, com o total em destaque. A notificação desaparece após seis segundos, com pausa enquanto estiver em foco ou sob o mouse. Use o botão de fechar ou Escape para dispensá-la. Em **Configurações da ficha**, ajuste **Volume das rolagens**. Em 0%, os sons de dados e de resultado ficam silenciados neste navegador.
- O dado escolhido antes da soma do bônus define o efeito. Um 20 ilumina as bordas em verde. Um 1 ilumina as bordas em vermelho e faz a ficha tremer brevemente. Com a redução de movimento do dispositivo ativada, o resultado continua em destaque na notificação sem pulso nem tremor.
- Use **Por grau** para ver as perícias de maior treinamento primeiro e **Por nome** para voltar à ordem alfabética. As marcas **Só treinado**, **Carga** e **Kit** indicam as regras de uso. A marca de carga inclui a penalidade vigente. Alguns usos de perícia exigem kit. Nesses casos, aplique −5 em Extra se o personagem estiver sem o kit.
- Sem proficiência em uma proteção equipada, os testes de Força e Agilidade perdem dois dados. Escudos exigem a mesma proficiência de uma proteção pesada. Registre concessões da mesa em **Resistências e proficiências**. O campo de anotações é apenas descritivo.
- Em críticos e falhas, o efeito sonoro começa cerca de 120 ms depois do início dos dados.

### Inventário

Os itens aparecem em ordem alfabética por grupo. **Adicionar** abre um catálogo com busca e abas de armas de disparo (armas de fogo e de projéteis), armas brancas, munições, proteções, equipamentos e itens paranormais. O filtro de proficiência encontra itens que o agente sabe usar, itens que aplicam penalidade ou armas de um grupo específico. Abra o item para ver os detalhes ou use **Adicionar** para conferir carga e categoria no editor antes de salvar. **Item personalizado** cadastra um equipamento fora do catálogo.

- Em **Itens paranormais → Faixas da Vidência**, equipe a faixa para ver a Esquiva em alcance médio no resumo das proteções. Abra Fortitude, Reflexos ou Vontade para usar o bônus de resistência. O cartão do item permite procurar pistas por 2 PE e encerrar o uso na cena.
- Em **Itens paranormais**, escolha entre os componentes ritualísticos e os equipamentos de investigação e contenção. Amarras e Scanner têm seleção de elemento no editor.
- No editor, toque na câmera para adicionar uma foto. Use **Trocar foto** ou a lixeira para alterá-la ou removê-la. Escolha o formato e ajuste o recorte antes de salvar o item. A miniatura usa até 384 pixels no lado maior. A foto acompanha a ficha no JSON.

- Informe os **pontos de prestígio** para atualizar patente, limite de crédito e quantidades permitidas nas categorias I a IV. Os contadores mostram a quantidade atual e o limite. A origem Magnata aumenta o crédito e o treinamento em Profissão permite um item adicional da categoria correspondente ao grau. Edite o total à direita da barra de cada categoria. A diferença acompanha a patente e a Profissão. Apague o valor para restaurar o limite padrão.
- Abra o cartão de um item para consultar os efeitos, editar ou remover. Armas, proteções e acessórios têm **Equipar** ou **Guardar** junto de **Editar** e **Remover**. A categoria 0 consome apenas carga. Com as restrições ativas, a ficha impede aumentar uma cota excedida. Se a patente baixar, os itens já salvos permanecem e a ficha destaca as pendências.
- Em **Homebrews → Itens → Novo item** ou em **Inventário → Adicionar → Item personalizado**, escolha o tipo de item. Para armas, informe os dados de combate. Para munições, escolha o calibre compatível ou use uma munição personalizada. Se o item tiver uma maldição, escolha seu elemento e descreva o efeito. A ficha aplica os limites de patente e registra o preço da maldição ao equipar. Resolva o efeito personalizado na mesa. O campo de espaços aceita valores como **0,5**.
- Use **Inventário → Adicionar → Acessórios** para encontrar Vestimenta, Utensílio, Kit de perícia e acessórios personalizados. Em **Homebrews → Itens**, salve as modificações e maldições compatíveis com cada tipo. Use **Adicionar melhoria personalizada** para registrar um efeito definido pela mesa que acompanhe o item ao entrar na ficha.
- Em **Habilidades → A Favorita**, selecione a arma do Aniquilador ou transfira o benefício no editor da arma. A redução de I passa para II com **Técnica Secreta** e III com **Máquina de Matar**. Os demais benefícios disponíveis no editor são **Ferramenta de Trabalho**, **Ferramenta Favorita**, **Mochila de Utilidades** ou **Ferramentas Paranormais**. Desmarque a escolha anterior para transferir o benefício a outro item.
- **Equipar** atualiza a Defesa e as resistências aplicáveis. O escudo pode ser usado com uma proteção. Trocar de proteção mantém a anterior no inventário. Cada peça conta uma vez na carga, equipada ou guardada.
- A capacidade é de 5 espaços por ponto de Força, ou 2 espaços com Força zero. **Inventário Otimizado** soma o Intelecto à Força para esse cálculo. **Mochila militar** concede 2 espaços adicionais. A sobrecarga reduz em 5 a Defesa e as perícias de carga, e em 3 m o deslocamento. Com as regras ativas, o máximo é o dobro da capacidade.

O editor permite ajustar a proficiência, o tipo de arma, a empunhadura, os danos, o crítico, o alcance, a munição, a categoria e os espaços em cada cópia da arma. Em armas corpo a corpo, um alcance maior indica arremesso. Informe o dano com duas mãos para habilitar a empunhadura alternativa. O bônus fixo de uma fórmula como `1d10+2` entra uma vez no crítico. A prévia inclui as melhorias. Se uma delas for incompatível com o novo tipo, remova-a antes de salvar.

### Modificações e maldições

Em **Inventário → cartão do item → Editar**, clique no **+** de Melhorias. Alterne entre **Modificações** e **Maldições** e busque por nome, elemento ou efeito. Leia as descrições e use **+** para incluir a melhoria no rascunho. No cartão aplicado, ajuste as escolhas ou use **Remover**. Confirme em **Salvar item**.

- A ficha oferece as opções compatíveis com o modelo original, mesmo quando o nome muda. Armas, soqueiras, balas, proteções, escudos e acessórios têm listas próprias. Itens genéricos continuam com anotações livres.
- Cada melhoria normal soma uma categoria. A primeira maldição soma duas e cada maldição adicional soma uma. A ficha verifica elementos opressores, patente mínima de Agente especial (50 PP), vagas e categoria final até IV após as reduções. As restrições podem ser desligadas nas configurações.
- **Proteção pesada** fornece resistência 2 a balístico, corte, impacto e perfuração. **Blindada** aumenta esses valores para 5 e ocupa um espaço adicional. **Tanque de Guerra** acrescenta 2 à Defesa e à resistência da proteção pesada. **Cinética** concede resistência geral 2, ou 5 na pesada. Para o mesmo dano, vale a maior resistência de equipamento. A ficha soma fontes independentes como Petrificado e Resistir a Elemento. Valores manuais funcionam como mínimos, evitando duplicar anotações antigas.
- Escolha as perícias de kits, utensílios e vestimentas no editor. Os bônus de equipamentos usam o maior valor por perícia e preservam o campo Extra. Em **Perícias**, abra o nome para rolar testes situacionais, como resistir a um efeito de área com Antibombas. Para **Vitalidade** e **Esforço Adicional**, marque quando completar um dia de uso.
- Em **Combate**, escolha a munição se houver mais de um pacote compatível. **Calibre Grosso** exige munição específica, de mesma categoria que a comum. O atalho da arma já marca essa opção. **Dum Dum** aumenta o multiplicador e **Explosiva** soma 2d6 uma vez. **Lancinante** multiplica seu dado de Sangue no crítico.
- Marcar uma ativação no ataque mostra o custo. Rolar **Ataque** desconta os PE. **Ritualística** guarda um ritual elegível ao pagar o custo e permite descarregá-lo após o acerto. **Conjuração** aparece em Rituais ao empunhar o acessório. Em **Efeitos dos equipamentos**, use as ações e rolagens disponíveis para os itens equipados.
- A mesa confirma a falha no resultado da rolagem para aplicar o preço em SAN. Guardar o item mantém sua influência. Entre missões, libere os itens guardados no resumo de proteções. A mesa acompanha os alvos, a duração, os limites por cena ou rodada, os PV temporários e o gasto acumulado de PE por turno.

As referências são as páginas impressas 26, 53, 57, 60–66, 78, 82, 144–147 e 312–313 do livro básico. As descrições na interface são resumos próprios.

### Combate

- Em **Detalhes → Combate**, use **Equipar armas** para abrir o inventário. Selecione **Equipar** ou marque **Equipar agora** no editor. Armas equipadas são atalhos de combate e continuam pesando na mochila. A mesa controla quais estão nas mãos. Para bastão e espada, a empunhadura altera o dado de dano.
- Cada modo da arma tem botões próprios de ataque, **Dano** e **Crítico**. Tiro, rajada, disparo e arremesso usam Pontaria com Agilidade. Abra **Coronhada** para acessar o ataque com Luta e Força, o dano e o crítico sem gastar munição. A ficha identifica a perícia e o atributo atuais. Nos ataques corpo a corpo ajustáveis, use **Trocar perícia/atributo**. Luta usa Força por padrão. Com armas ágeis, como a faca, o modo automático escolhe Agilidade quando ela é maior que Força. Em **Ajustar ataque e dano**, marque a exceção se uma regra específica do ataque permitir a troca. A Força continua disponível como escolha manual. Os ajustes ficam salvos por arma.
- O ataque inclui o grau, o bônus extra da perícia, os ajustes da arma e as penalidades aplicáveis. Sem proficiência na arma, o ataque perde dois dados. Com zero dados, role dois e mantenha o menor. Cada ponto negativo acrescenta mais um dado a essa rolagem.
- A margem de ameaça é comparada ao dado escolhido. A mesa confere o acerto contra a Defesa do alvo. **Crítico** multiplica os dados básicos, somando os dados adicionais e bônus fixos uma única vez. Por exemplo, um revólver com +3 causa 2d6+3 ou 6d6+3 no crítico.
- Em **Ajustar ataque e dano**, informe bônus circunstanciais. Ataques que exigem munição verificam se há um pacote adequado no inventário. Adicione o pacote pelo atalho da arma ou pelo inventário. A rolagem preserva o pacote. Em **Rituais**, abra **Componentes ritualísticos** para conferir e adicionar os conjuntos por elemento. Medo e elementos com afinidade dispensam componentes. A mesa controla recargas, efeitos de cena e a resistência do alvo.

- Em **Resistências e proficiências**, adicione resistências por tipo e valor e selecione os tipos aos quais o agente é vulnerável. **Receber dano** dobra as parcelas vulneráveis e aplica a resistência correspondente antes de descontar os PV. Dano mental usa Sanidade.

### Habilidades, rituais e perfil

- Em **Homebrews**, preencha os dados do ritual e adicione os efeitos de cada versão. Dano, cura e PV temporários aceitam fórmulas como `3d8+2`. Bônus, condições e outros efeitos aparecem no resultado para resolução na mesa. Discente e Verdadeiro têm os próprios ajustes logo abaixo das descrições. Na conjuração, **Editar uso** permite alterar os efeitos só para aquele uso.
- Na ficha, **Integrada** indica que há suporte para pelo menos parte do efeito. **Ativo** indica um efeito que já está aplicado. Edite as especialidades de Perito no cartão da habilidade. O campo de bônus de cada perícia soma o valor automático ao ajuste manual, e a linha sob a perícia identifica as fontes.
- Em **Ritual Predileto**, escolha um ritual da ficha, inclusive homebrew. O ritual escolhido recebe redução de 1 PE, com piso de 1 PE após somar outras reduções. **Conjuração** também aceita homebrews de 1º círculo aprendidos na ficha. Ao conjurar, confira ou ajuste os dados, o tipo de dano e o alvo. A mesa aplica os resultados ao alvo.
- Em **Perfil → Exportar PDF**, baixe a ficha editável do CINCO. Em **Modelo pessoal**, você também pode escolher seu arquivo **FichaDosAgentesEditavel.pdf** para uso local.
- **Abrir retrato para OBS** mostra o retrato transparente em outra guia. Em **Configurações da ficha → Configurar retrato para OBS**, o padrão **Automático · por cena** acompanha a cena iniciada pelo mestre quando a ficha é aberta pela campanha. Em combate aparecem PV e PE, na investigação SAN e PE e no interlúdio os três. Sem cena ativa ou na biblioteca local aparece só a vida.
- Escolha **Completo** para exibir o painel com barras, **Overlay · só vida** para manter apenas os PV ou **Personalizado** para escolher os valores manualmente. Os modos automático e personalizado permitem ajustar a fonte, a margem e as rotações. Distâncias negativas sobrepõem o texto à foto. Cada estado do personagem aceita uma imagem ou GIF.
- Para usar a fonte de navegador do OBS, abra a ficha no servidor Flask do CINCO, gere o link em **Configurar retrato** e informe **1920 × 1080** na fonte. Mantenha a ficha aberta. O link dá acesso somente aos dados exibidos no retrato e pode ser desativado no mesmo painel.

- As origens dos marca-páginas são Cientista Forense, Dublê, Escritor, Gaudério Abutre, Ginasta, Professor e Revoltado. Abra a habilidade de origem para ativar bônus situacionais e encerrar os efeitos da cena ou da rodada. Registre o bônus de Aula de Campo na ficha do aliado. Mobilidade Acrobática entra automaticamente na Defesa e no deslocamento.
- **Barganha Insana** recupera PV e PE e limpa as condições marcadas. No fim da cena, use o botão em **Rituais** para aplicar a perda permanente de 1d4 SAN por conjuração. A pendência fica salva mesmo após fechar a ficha.
- Os cards são agrupados por classe, origem, poder, trilha ou homebrew. Habilidades de trilha mostram o percentual antes do nome e aparecem em ordem crescente de NEX. O selo **✓ Ativo** indica que o efeito descrito no card já entra nos cálculos da ficha. Os rituais são agrupados por elemento e círculo.
- Cada card separa a ambientação da regra. Abra o card e use **Editar** para personalizar nome, custo em PE, ambientação, efeito e dados de uso. Rituais também têm campos para círculo e versões Discente e Verdadeiro. As alterações ficam na ficha atual e preservam o catálogo. **Excluir** pede confirmação antes de remover o card.
- Em **Editar → Bônus**, personalize o valor registrado em habilidades, rituais e itens. Os efeitos integrados usam a edição nos cálculos correspondentes. Use `/` para separar patamares ou versões quando o editor indicar esse formato. Deixe o campo vazio para restaurar o padrão de um efeito integrado. Para efeitos resolvidos na mesa, escreva o valor e onde ele se aplica.
- **Habilidades** mostra as especialidades escolhidas na descrição de Perito. Use **Adicionar habilidade** para buscar poderes e trilhas por classe ou poderes paranormais por elemento.
- **Rituais** mostra a DT padrão (10 + limite base de PE + Presença). Use **Adicionar ritual** para filtrar por elemento e círculo. Em **Varia**, Amaldiçoar Arma aparece uma vez. Ao aprender, escolha Conhecimento, Energia, Morte ou Sangue.
- A aba **Homebrews** de cada catálogo permite criar e reutilizar entradas no navegador. Use as barras de navegação e abra o nome para ler o efeito antes de adicionar. Os rituais também mostram custo, execução, alcance, duração, resistência e versões disponíveis.
- Quando um botão estiver bloqueado, abra o nome para conferir os requisitos. A ficha verifica classe, NEX, atributos, treinamento, poderes anteriores, trilha, elementos e acesso aos círculos. A engrenagem também está acessível de dentro do catálogo.
- Consulte **Progressão da classe** em **Habilidades**. Em **Perfil**, registre aparência, personalidade, história, objetivo e anotações de missão.

### Afinidade elemental

A partir de 50% de NEX, abra **Escolher afinidade** acima da vida ou na progressão de 50%. Selecione um símbolo para ler a descrição e confirme o elemento. É possível voltar sem escolher, alterar a afinidade depois ou reduzir o NEX. A escolha fica salva e seus benefícios ficam suspensos abaixo de 50%.

- Na ficha, a afinidade entra em vigor assim que você confirma. Esta é uma convenção do CINCO. O livro básico prevê a ativação ao transcender depois da escolha.
- Na janela de uma perícia, escolha o elemento do efeito antes de rolar. A ficha aplica **+2d20** contra o próprio elemento e **−2d20** contra o opressor. A rolagem rápida continua fazendo um teste comum. A afinidade por si só não dobra o dano recebido. O dano dobrado exige vulnerabilidade explícita (livro básico, pp. 114 e 180).
- A redução de dano depende de **Resistir a Elemento**. O poder concede 10 de resistência. Adquiri-lo pela segunda vez para o elemento da afinidade eleva a resistência a 20.

### Conjurar rituais

Abra **Rituais → Usar**, escolha a versão e indique se vai testar Ocultismo no CINCO ou na mesa. A prévia mostra o custo, o saldo de PE e os requisitos de círculo e afinidade. Para esta mesa, a DT do teste é **15 + PE gastos**. O jogador controla os ajustes de SAN, inclusive as perdas permanentes e as de Medo.

- Componentes do mesmo elemento da afinidade são dispensados. **Permitir armas sem munição e rituais sem componentes** pode ser configurada por ficha.
- **Arma Atroz** afeta a arma corpo a corpo escolhida. **Amaldiçoar Arma** acrescenta dados elementais à arma ou ao pacote de munição. Abra o item no inventário para encerrar o efeito.
- As fórmulas integradas rolam dano, cura ou PV temporários. Aplique resistências, efeitos condicionais e consequências nos alvos na mesa. Em campanha, acompanhe a duração no Escudo. Fora da campanha, acompanhe a duração na mesa.
- Uma conjuração reúne os dados do efeito e do teste em um único resultado, com um som de dados.

### Usar habilidades

Abra o cartão em **Habilidades** e clique em **Usar** nas habilidades com custo ou nos homebrews. Confira o efeito, ajuste as opções e verifique o saldo previsto. Os PE só são descontados ao confirmar, mesmo que o teste falhe. Use **Desfazer gasto** no resultado mais recente para devolver os PE enquanto o saldo permanecer igual e a ficha estiver aberta.

- **Ataque Especial** permite escolher uma arma equipada e distribuir o bônus entre ataque e dano. Depois do ataque, confirme na mesa se acertou e use **Dano** ou **Crítico** uma vez. Também é possível resolver o ataque na mesa.
- **Perito** adiciona o dado à especialidade escolhida. **Eclético** e **Engenhosidade** alteram o grau só para aquele teste.
- Use **Ajuste da mesa** para acrescentar um bônus ou uma penalidade ao teste, ataque ou dano. Em efeitos resolvidos pelo grupo, registre o bônus combinado no campo de texto. Os ajustes aparecem no resultado e no registro do mestre quando a ficha está em campanha.
- **Faro para Pistas** oferece Investigação e Percepção. A prévia considera o limite de PE, o custo mínimo e a condição Alquebrado. A ficha compartilhada acompanha o gasto acumulado durante o turno ou a rodada de investigação.

Os cálculos e as tabelas usam como referência o livro básico, páginas impressas 14–36, 39–41, 48, 51–53, 62, 78, 88–89, 114–143 e 310–311. A mesa escolhe os avanços de atributo e de grau. A escolha dos poderes de classe e da trilha inicial cabe ao jogador.

## Onde ficam as fichas

Na primeira visita, a página inicial oferece criação, importação ou acesso à biblioteca. Quem já tem fichas salvas vai direto à biblioteca.

**Ctrl+Z** ou **Cmd+Z** desfaz uma gravação da ficha ou da biblioteca. Acrescente **Shift** para refazer. O histórico é temporário, limitado a 30 ações e ao espaço reservado na memória da página. Recarregar a página encerra o histórico. Ao editar texto, os atalhos continuam sob controle do navegador.

O protótipo salva as fichas e os homebrews no `localStorage` do navegador. Volte pelo mesmo endereço, porta e perfil de navegador para acessar seus dados. Trocar de `127.0.0.1` para `localhost`, por exemplo, abre uma biblioteca separada.

**Antes de limpar o navegador ou trocar de endereço, guarde o JSON e teste a recuperação em outro perfil.** O CINCO lê o arquivo localmente, inclusive no GitHub Pages.

- Para uma ficha, use **••• → Baixar JSON** ou **Compartilhar → Baixar ficha em JSON**. O arquivo inclui o retrato, as anotações e os dados pessoais da ficha. Para enviar apenas o texto, escolha **Copiar resumo**.
- Para salvar todas, abra **Importar** (ícone de envio no celular) e escolha **Baixar todas as fichas em JSON**.
- No novo endereço, abra **Importar**, selecione o arquivo e confira a prévia. Confirme para criar cópias com novos identificadores. As fichas existentes são preservadas, inclusive as de mesmo nome. Um arquivo inválido ou que exceda o espaço local impede a gravação do lote.
- São aceitos arquivos individuais antigos do CINCO e cópias da biblioteca. As fichas levam os homebrews que usam. Os catálogos pessoais e as preferências do navegador ficam no dispositivo original. O servidor sincroniza apenas as cópias da campanha. Ainda não há conversor de arquivos do CRIS.

## Em desenvolvimento

Faltam as escolhas específicas de algumas origens, como a especialização de Profissão. A execução automática de rituais está em estudo. O bestiário cobre as criaturas e relíquias do livro básico. A seleção de NPCs é parcial.

## Testes

A exportação usa [pdf-lib 1.17.1](https://www.npmjs.com/package/pdf-lib/v/1.17.1), incluída em `frontend/js/vendor/pdf-lib/` com sua licença MIT.

Com o ambiente Python ativado e Node.js disponível, execute os dois comandos. A suíte Python também compara os resultados do Flask e da versão estática.

```sh
node --test tests/*.test.cjs
python3 -m unittest discover -s tests -v
```

### Responsividade e acessibilidade

O teste de interface usa Playwright e axe-core em uma origem local isolada. Ele cria uma ficha de teste sem acessar a biblioteca real. As dependências de desenvolvimento exigem Node.js 20 ou superior e não são carregadas pelo site.

```sh
npm ci
npx playwright install chromium webkit firefox
npm run test:interface -- chromium webkit firefox
```

Para executar em um único motor, passe apenas o nome dele. Sem argumentos, o teste usa Chromium ou o Chrome instalado. Para guardar capturas, defina `CAPTURAS=.work/telas` antes do comando e execute um motor por vez.

- O roteiro percorre as boas-vindas, os homebrews, a biblioteca, a criação, a ficha, as configurações do OBS, os catálogos, o inventário, a proficiência, as rolagens de combate, as condições e a progressão. Verifica o tamanho dos botões em grupo, a largura do conteúdo e o espaço disponível para listas e painéis em 38 combinações de janela e tamanho de fonte, de 280 a 3840 pixels de largura, incluindo paisagem, tablet em tela dividida e texto a 150% e 200%.
- O axe-core verifica critérios automatizáveis das [WCAG 2.2](https://www.w3.org/TR/WCAG22/) nos níveis A e AA a 390, 820, 1091 e 1440 pixels de largura. O roteiro também testa atalhos de teclado, foco, toque e mouse. No Chromium, a navegação da ficha é exercitada com cores forçadas.
- Antes de uma versão pública, confira em aparelhos reais a abertura do teclado virtual, a mudança de orientação e o zoom. Com VoiceOver ou TalkBack, confira a leitura dos atributos, o anúncio de resultados e condições e o retorno do foco ao fechar cada diálogo. A automação não certifica conformidade integral.

## Créditos e direitos

- CINCO é um projeto independente e gratuito de trvzera, sem vínculo oficial com os titulares de Ordem Paranormal.
- Rafael “Cellbit” Lange criou o universo de [Ordem Paranormal](https://ordemparanormal.com.br/). A [Jambô Editora](https://jamboeditora.com.br/) publica o RPG. As descrições são resumos próprios de consulta e o livro básico continua sendo a referência da mesa.
- O selo segue a [Licença da Comunidade](https://ordemparanormal.com.br/licenca). As marcas, elementos narrativos e demais conteúdos de terceiros pertencem aos seus respectivos titulares.
- O retrato do OBS inclui [Barlow Semi Condensed](frontend/assets/fonts/OFL-Barlow.txt) e [Rajdhani](frontend/assets/fonts/OFL-Rajdhani.txt), com suas respectivas licenças.
- Os símbolos dos quatro elementos foram fornecidos pelo responsável pelo projeto. As frases de abertura se referem às páginas 100–107 do livro básico.
- Fontes de afinidade — [Art Dystopia](frontend/assets/fonts/ArtDystopia.txt) com [Metal Mania](frontend/assets/fonts/OFL-MetalMania.txt) para caracteres ausentes, [Jim Nightshade](frontend/assets/fonts/OFL.txt), [Rubik Glitch](frontend/assets/fonts/OFL-RubikGlitch.txt) e [Spiral ST](https://www.1001fonts.com/spiral-st-font.html) incorporada ao estilo de Morte.
- Ícones animados fornecidos para o CINCO, com vetores [Font Awesome Free](https://fontawesome.com/license/free) de Fonticons, Inc., adaptados sob [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Player [Lottie Web](frontend/js/vendor/lottie-web/LICENSE.md).
- Ícones do [Lucide](frontend/assets/LICENSE-lucide.txt). O responsável pelo projeto forneceu o diagrama de atributos e os efeitos sonoros. A preparação dos sons (ElevenLabs) e dos resumos de regras contou com auxílio de IA. O site não envia dados das fichas para serviços de IA.
- O código e os demais materiais autorais do projeto estão sujeitos à [licença proprietária do CINCO](LICENSE). A publicação do repositório não concede permissão geral de reutilização.
