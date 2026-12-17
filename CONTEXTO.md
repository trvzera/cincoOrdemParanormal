# CINCO

Projeto pessoal de fichas de RPG para Ordem Paranormal. O nome provisório remete aos cinco elementos, aos cinco atributos e aos 5% de NEX. A pasta de trabalho é /Users/trvzera/Desktop/cinco. Não sincronizar com cópias antigas de outras pastas.

## Como testar

Abra a pasta no VS Code e use o Live Server em index.html. O front usa HTML, CSS e JavaScript puro. Os ícones Lucide 0.468.0 ficam em js/icons.js, com licença em assets/LICENSE-lucide.txt. Os dados de teste ficam no localStorage do navegador, associados à origem, inclusive à porta. Não há backup em servidor. Não limpar os dados ao testar.

## O que existe

- index.html, css/style.css e js/script.js implementam a biblioteca “Minhas fichas”. Há busca, filtros de classe, grade/lista, menu recolhível e navegação inferior no celular.
- O modal de nova ficha salva nome, classe, NEX e, opcionalmente, origem e retrato. A busca inclui a origem. Nos cards, a classe e a origem aparecem juntas, sem ícone. O NEX aparece só em texto. Os cards ainda exibem um aviso ao clicar. As seções ainda indisponíveis exibem um aviso.
- O menu de três pontos na grade e na lista permite fixar ou desafixar, compartilhar, duplicar e excluir com confirmação. Os fixados ficam na barra lateral e no menu do celular. Selecionar um deles pesquisa o nome em todas as classes. A cópia recebe outro ID e começa desafixada. Uma biblioteca esvaziada permanece vazia após recarregar.
- Compartilhar permite copiar o resumo de texto ou enviá-lo pelo sistema quando o navegador oferece essa opção. O download JSON contém apenas a ficha escolhida, incluindo o retrato pessoal quando houver. Não há link público nem importação de JSON implementada.
- A interface adapta as [Human Interface Guidelines da Apple](https://developer.apple.com/design/human-interface-guidelines/) para a web. Usa fontes do sistema nos controles, títulos serifados, espaçamentos em múltiplos de 4 px, cores por função e áreas de toque de 44 px. A grade se adapta ao espaço disponível na biblioteca. Há suporte às preferências de contraste aumentado e movimento reduzido.
- Os filtros de classe e o seletor grade/lista usam uma cápsula deslizante compartilhada por grupo (`.segments`). A cápsula acompanha a largura do botão selecionado em 320 ms, com reposicionamento imediato ao redimensionar ou reduzir movimento. Aceita toque, clique, setas, Home e End. No celular, as classes ficam abaixo da busca e o seletor de visualização fica ao lado dela. O efeito usa CSS e JavaScript, sem depender de Lottie.
- Os nove retratos de exemplo ficam em assets/agentes.png. O mapeamento e o prompt estão em assets/retratos.md. Fotos pessoais têm prioridade e fichas novas podem continuar sem foto.
- Manter a interface escura, monocromática, minimalista, com títulos serifados e clima de investigação. Sem liquid glass. Cards compactos horizontais, sem banner ou seta, com foto opcional à esquerda em degradê. Preservar o hover dos cards e o recorte lateral que mantém os ícones alinhados. Testar no celular e no desktop.

## Próximas decisões

1. Concluir a biblioteca com o usuário. Depois, “Nova ficha” deve levar a uma página própria em pages/ e cada card deve abrir a ficha correspondente pelo ID. Combinar o desenho dessas telas antes de implementar.
2. Prioridade original do usuário para 20/12/2026: preservar suas fichas antes do encerramento anunciado do CRIS em 23/12. Ainda falta confirmar o formato de exportação e testar recuperação. O protótipo atual não importa fichas do CRIS.
3. Depois do protótipo, usar Flask/Python para persistência e cálculos. Página inicial, login e integração com a API de contas do amigo ficam para depois.
4. Antes de publicar, verificar permissões de uso do conteúdo do livro básico. Manter Sobrevivendo ao Horror e Arquivos Secretos fora do escopo. Homebrews estão previstos.
