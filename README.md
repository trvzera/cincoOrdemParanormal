# CINCO

Biblioteca de fichas para quem joga **Ordem Paranormal RPG**. Crie um agente, encontre uma ficha pelo nome ou pela origem e compartilhe um resumo com a mesa.

O nome CINCO faz referência aos cinco elementos, aos cinco atributos e aos 5% de NEX.

![Biblioteca do CINCO com nove agentes de exemplo, filtros de classe e fichas fixadas](docs/biblioteca.png)

[Ver a biblioteca no celular](docs/biblioteca-mobile.png)

## Primeiros passos

O CINCO usa HTML, CSS e JavaScript puro. Os ícones e retratos de exemplo vêm com o projeto. Para executar com Python 3, abra um terminal e rode os comandos abaixo.

```sh
git clone https://github.com/trvzera/cincoOrdemParanormal.git
cd cincoOrdemParanormal
python3 -m http.server 5500 --bind 127.0.0.1
```

Abra [http://127.0.0.1:5500](http://127.0.0.1:5500). Se preferir usar o VS Code, abra a pasta do projeto e inicie o Live Server pelo arquivo `index.html`.

## Como usar

1. Selecione **Nova ficha** e informe nome, classe e NEX. A origem e o retrato são opcionais.
2. Use **⌘ K** no Mac ou **Ctrl K** nos demais sistemas para buscar por nome, classe, origem ou NEX. A busca ignora acentos.
3. Alterne entre grade e lista. Nos seletores, use as setas para mudar de opção ou **Home** e **End** para ir aos extremos.
4. Abra **•••** em uma ficha para fixar, duplicar, compartilhar ou excluir. As fichas fixadas aparecem na barra lateral e no menu do celular.

## Onde ficam as fichas

O protótipo salva as fichas no `localStorage` do navegador. Volte pelo mesmo endereço, porta e perfil de navegador para acessar seus dados. Trocar de `127.0.0.1` para `localhost`, por exemplo, abre uma biblioteca separada.

**Antes de limpar os dados do navegador, guarde uma cópia de cada ficha importante.** Em **••• → Compartilhar → Baixar ficha em JSON**, você pode salvar os dados da ficha, incluindo o retrato enviado. Para enviar apenas o texto, escolha **Copiar resumo**.

Ainda não há sincronização com servidor, restauração pelo JSON ou importação do CRIS.

## Em desenvolvimento

A próxima etapa é criar uma página dedicada à criação de agentes e abrir cada ficha pelo seu identificador. Hoje, clicar no card confirma a seleção. Campanhas, homebrews e contas ainda estão em planejamento.

## Créditos

Projeto pessoal e independente de fãs de Ordem Paranormal RPG. Os ícones são do [Lucide](assets/LICENSE-lucide.txt). Os [retratos de exemplo](assets/retratos.md) foram gerados por IA para o protótipo.
