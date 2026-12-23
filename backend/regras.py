"""Cálculos de personagem. Livro básico, pp. 14–36, 53 e 62."""

from typing import NamedTuple


class Classe(NamedTuple):
    vida: int
    esforco: int
    sanidade: int
    ganho_pv: int
    ganho_pe: int
    ganho_san: int


CLASSES = {
    "Combatente": Classe(20, 2, 12, 4, 2, 3),
    "Especialista": Classe(16, 3, 16, 3, 3, 4),
    "Ocultista": Classe(12, 4, 20, 2, 4, 5),
}
SOBREVIVENTE = Classe(8, 2, 8, 2, 1, 2)
ATRIBUTOS = {"Agilidade", "Força", "Intelecto", "Presença", "Vigor"}
NEX = (*range(5, 100, 5), 99)
# Bônus na Defesa e espaços ocupados.
PROTECOES = {"none": (0, 0), "light": (5, 2), "heavy": (10, 5)}


def calcular_ficha(dados):
    """Recebe só dados mecânicos. Não grava a ficha nem o histórico do agente."""
    if not isinstance(dados, dict):
        raise ValueError("Dados inválidos.")
    nex = dados.get("nex")
    if type(nex) is not int or nex not in (0, *NEX):
        raise ValueError("Nível de exposição inválido.")
    sobrevivente = nex == 0
    nivel = 1 if sobrevivente else NEX.index(nex) + 1
    nome = dados.get("className")
    if (sobrevivente and nome != "Sobrevivente") or (not sobrevivente and (not isinstance(nome, str) or nome not in CLASSES)):
        raise ValueError("Classe inválida.")
    classe = SOBREVIVENTE if sobrevivente else CLASSES[nome]
    origem = dados.get("origin")
    sozinho = origem == "Revoltado" and dados.get("solo") is True
    if not isinstance(origem, str):
        raise ValueError("Origem inválida.")
    valores = dados.get("attributes")
    if not isinstance(valores, dict) or set(valores) != ATRIBUTOS:
        raise ValueError("Informe os cinco atributos.")
    pontos = list(valores.values())
    if any(type(n) is not int or not 0 <= n <= 5 for n in pontos):
        raise ValueError("Cada atributo deve ser um inteiro entre 0 e 5.")
    # A compra inicial é restrita. Na ficha, o mestre pode conceder ajustes.
    if dados.get("mode", "creation") != "sheet":
        if nex not in (0, 5) or max(pontos) > 3 or pontos.count(0) > 1 or sum(pontos) != (8 if sobrevivente else 9):
            raise ValueError("Confira o NEX e a distribuição inicial de atributos.")
    protecao = dados.get("armor", "none")
    escudo = dados.get("shield", False)
    if not isinstance(protecao, str) or protecao not in PROTECOES or type(escudo) is not bool:
        raise ValueError("Proteção inválida.")
    defesa, espacos = PROTECOES[protecao]
    carga = dados.get("load", 0)
    otimizado = dados.get("optimized", False)
    mochila = dados.get("backpack", False)
    reduzido = dados.get("reducedGear", False)
    if any(type(valor) is not bool for valor in (otimizado, mochila, reduzido)) or (reduzido and not (espacos or escudo)):
        raise ValueError("Benefícios de carga inválidos.")
    forca = valores["Força"] + (valores["Intelecto"] if otimizado else 0)
    capacidade = (5 * forca or 2) + 2 * mochila
    equipamento = espacos + 2 * escudo - int(reduzido)
    if type(carga) not in (int, float) or not 0 <= carga <= 2 * capacidade:
        raise ValueError("A carga total não pode exceder o dobro da capacidade.")
    total = round(carga + equipamento, 10)
    if total > 2 * capacidade:
        raise ValueError("A carga total não pode exceder o dobro da capacidade.")
    sobrecarga = total > capacidade
    sanidade = classe.sanidade // 2 if origem == "Cultista Arrependido" else classe.sanidade
    # Os aumentos de Vigor e Presença são retroativos. A redução do
    # Cultista afeta apenas a Sanidade inicial, antes dos ganhos por NEX.
    return {
        "resources": {
            "PV": classe.vida + (nivel - 1) * classe.ganho_pv
                  + nivel * (valores["Vigor"] + (not sobrevivente and origem == "Desgarrado")),
            "PE": classe.esforco + (nivel - 1) * classe.ganho_pe
                  + nivel * valores["Presença"] + ((nivel + 1) // 2 if origem == "Universitário" else 0),
            "SAN": sanidade + (nivel - 1) * classe.ganho_san + (nivel if not sobrevivente and origem == "Vítima" else 0),
        },
        "defense": 10 + valores["Agilidade"] + defesa + 2 * escudo
                   + (2 if origem in ("Policial", "Ginasta") else 0) + sozinho - (5 if sobrecarga else 0),
        "speed": (6 if sobrecarga else 9) + (3 if origem == "Ginasta" else 0),
        "capacity": capacidade,
        "overloaded": sobrecarga,
        "effortLimit": 1 if sobrevivente else nivel + sozinho + (origem == "Universitário"),
    }
