"""Regras da mesa. As fichas, a ordem e a cena são gravadas na mesma transação."""
import re
from copy import deepcopy
from secrets import randbelow, token_hex
from time import time

THREAT_PHOTO = re.compile(r"data:image/(webp|png|jpeg);base64,[a-zA-Z0-9+/]+=*")

MEALS = ("Favorito", "Nutritivo", "Energético", "Rápido")
REST = {"Precária": .5, "Normal": 1, "Confortável": 2, "Luxuosa": 3}
ACTIONS = ("Alimentar-se", "Dormir", "Exercitar-se", "Ler", "Manutenção", "Relaxar", "Revisar caso")


def uid():
    return token_hex(12)


def check(ok, message="Dados inválidos. Confira os campos."):
    if not ok:
        raise ValueError(message)


def number(value, low=-100, high=999):
    check(type(value) is int and low <= value <= high, f"Informe um inteiro entre {low} e {high}.")
    return value


def text(value, size=2000, required=True):
    check(isinstance(value, str) and len(value) <= size and (not required or value.strip()))
    return value.strip()


def log(c, message):
    c["log"].insert(0, [int(time()), message])
    del c["log"][200:]


def scene(data):
    kind = data["kind"]
    check(kind in ("Combate", "Investigação", "Interlúdio"))
    s = dict(id=uid(), name=text(data["name"], 100), kind=kind, status="planned", round=0, step=0)
    if kind == "Combate":
        check(data["tie"] in ("book", "agi"))
        mode = data.get("roundMode", "automatic")
        check(mode in ("automatic", "manual"))
        s.update(tie=data["tie"], units={}, done=[], current=None, paused=False, roundMode=mode)
    elif kind == "Investigação":
        points = []
        check(0 < len(data["points"]) <= 80)
        for p in data["points"]:
            clues = [text(line) for line in p["clues"]]
            check(0 < len(clues) <= 50)
            points.append(dict(name=text(p["name"], 100), dt=number(p["dt"], 1),
                               clues=clues, found=[]))
        s.update(points=points, basic=text(data["basic"]), limit=number(data["limit"], 2, 6),
                 pressure=data.get("pressure") is True, failures=0, done=[], helped=[], expired=False)
    else:
        check(data["rest"] in REST and isinstance(data["meals"], list))
        check(all(item in MEALS for item in data["meals"]))
        s.update(rest=data["rest"], meals=data["meals"], plans={})
    return s


def add_agent(s, a):
    check(a["id"] not in s["units"], "Agente já está na cena.")
    s["units"][a["id"]] = dict(agent=True, name=a["sheet"]["name"], **a["initiative"],
                                value=None, first=s["round"] + 1, group=uid())


def threat(s, data):
    key = data.get("id") or uid()
    old = s["units"].get(key)
    check(not data.get("id") or (old and not old.get("agent")))
    info = data["info"]
    check(isinstance(info, dict) and len(info) <= 48)
    fields = {text(k, 50): text(v, 8000, False) for k, v in info.items()}
    maximum = number(data["max"], 1, 100000)
    unit = dict(name=text(data["name"], 80), agi=number(data["agi"], 0, 30),
                dice=number(data["dice"], -10, 30), bonus=number(data["bonus"]),
                info=fields, hp=number(data["hp"], 0, maximum), max=maximum,
                enemy=data["enemy"] is True and fields.get("Iniciativa") != "Manual", value=None, first=s["round"] + 1, group=uid())
    photo = data.get("photo", old.get("photo") if old else None)
    if photo:
        check(isinstance(photo, str) and len(photo) <= 180000 and THREAT_PHOTO.fullmatch(photo),
              "Imagem da ameaça inválida.")
        unit["photo"] = photo
    if old:
        unit.update({k: old[k] for k in ("value", "first", "group", "rank", "delayed", "waiting") if k in old})
    if not s["round"] and (not old or any(old[k] != unit[k] for k in ("enemy", "bonus", "agi", "dice"))):
        unit["group"] = "enemies" if unit["enemy"] else key
        unit["value"] = None
        if unit["enemy"] or (old and old["enemy"]):
            for other in s["units"].values():
                if other.get("enemy"):
                    other["value"] = None
    s["units"][key] = unit


def roll(unit):
    score = unit["dice"]
    dice = [1 + randbelow(20) for _ in range(score if score > 0 else 2 - score)]
    kept = max(dice) if score > 0 else min(dice)
    return kept + unit["bonus"], f"{dice} {unit['bonus']:+}"


def initiative(c, s, key, value, gm):
    unit = s["units"][key]
    check(unit["value"] is None or (gm and not s["round"]), "Iniciativa já definida.")
    group = [u for u in s["units"].values() if u["group"] == unit["group"]]
    base = min(group, key=lambda u: u["bonus"])
    details = "manual"
    if value is None:
        check(unit.get("info", {}).get("Iniciativa") != "Manual", "Informe a iniciativa manualmente.")
        value, details = roll(base)
    for u in group:
        u.update(value=number(value), rank=[])
    log(c, f"Iniciativa · {', '.join(u['name'] for u in group)} · {details} → {value}")


def break_ties(c, s):
    # Cada grupo compartilha um teste. O desempate não muda o valor da iniciativa.
    groups = {}
    for u in s["units"].values():
        if u["value"] is not None:
            groups.setdefault(u["group"], []).append(u)
    while True:
        tied = {}
        for group in groups.values():
            base = min(group, key=lambda u: u["bonus"])
            key = (base["value"], base["agi"] if s["tie"] == "agi" else 0, *base["rank"])
            tied.setdefault(key, []).append((base, group))
        if len(groups) == len(tied):
            return
        for same in tied.values():
            if len(same) < 2:
                continue
            for base, group in same:
                value = roll(base)[0] if s["tie"] == "book" else randbelow(1000000)
                log(c, f"Desempate · {base['name']} → {value}")
                rank = base["rank"] + [value]
                for u in group:
                    u["rank"] = rank


def order(s):
    bases = {}
    for u in s["units"].values():
        if u["group"] not in bases or u["bonus"] < bases[u["group"]]["bonus"]:
            bases[u["group"]] = u

    def priority(key):
        u = bases[s["units"][key]["group"]]
        delayed = u.get("delayed")
        return (u["value"] if u["value"] is not None else -1000,
                int(not delayed), u["bonus"] if delayed else 0,
                u["agi"] if delayed or s["tie"] == "agi" else 0, u.get("rank", []))
    return sorted(s["units"], key=priority, reverse=True)


# O relógio usa a posição real na iniciativa. Pausar e voltar a um turno
# interrompido não abrem um novo orçamento nem repetem efeitos de início.
def effort_clock(s, key):
    if not s or not s["round"] or s["status"] != "live":
        return None
    if s["kind"] == "Combate" and s.get("roundMode") != "manual" and s["current"] and key in s["units"]:
        slot = s.get("opened", {}).get(s["current"], [0, 0])[1]
    elif s["kind"] == "Investigação":
        slot = 0
    else:
        return None
    frame = f"{s['round']}:{slot}"
    spent = s.get("effort", {}).get(frame, {}).get(key, 0)
    return dict(scene=s["id"], frame=frame, spent=spent, paused=s.get("paused", False))


def spend_effort(c, s, key, price):
    clock = effort_clock(s, key)
    check(clock and not clock["paused"], "Retome o turno antes de gastar PE.")
    if price.get("scene") != clock["scene"] or price.get("frame") != clock["frame"]:
        raise RuntimeError("O turno mudou. Reabra a ação na ficha.")
    sheet = c["agents"][key]["sheet"]
    cost = number(price["cost"], 0, 999)
    minimum = number(price["minimum"], 0, 999)
    nex = sheet["nex"]
    limit = 20 if nex == 99 else nex // 5
    origin = sheet.get("origin") if not sheet.get("homebrew") else ""
    limit = 1 if nex == 0 else limit + int(origin == "Universitário") + int(origin == "Revoltado" and sheet.get("solo") is True)
    if price.get("ritual") is True and any(
        power.get("name") == "Presença Poderosa" and not power.get("homebrew")
        and (power.get("learnedNex") or 40) <= nex for power in sheet.get("addedAbilities", [])
    ):
        limit += sheet["attributes"]["Presença"] + int(any(
            item.get("equipped") and item.get("mods", {}).get("Carisma")
            for item in sheet.get("inventory", [])
        ))
    if price.get("undo") is True:
        check(cost <= clock["spent"], "O gasto já foi desfeito.")
        s["effort"][clock["frame"]][key] = clock["spent"] - cost
        return
    check(price.get("free") is True or cost <= sheet.get("current", {}).get("PE", sheet["resources"]["PE"]), "PE insuficientes.")
    check(not cost or price.get("free") is True or clock["spent"] + cost <= limit
          or (not clock["spent"] and cost == minimum), "O gasto ultrapassa o limite de PE deste turno.")
    s.setdefault("effort", {}).setdefault(clock["frame"], {})[key] = clock["spent"] + cost


def remove_effect(c, key, reason):
    effect = c["effects"].pop(key)
    record = c["agents"].get(effect["unit"])
    if record and effect.get("originUse"):
        sheet = record["sheet"]
        if sheet.get("originUse") == effect["originUse"]:
            for field in ("originUse", "readingSkill", "taughtAttribute"):
                sheet.pop(field, None)
            record["rev"] += 1
    if record and effect.get("vision"):
        record["sheet"].pop("visionUsed", None)
        record["rev"] += 1
    if record and effect.get("tag"):
        field = effect["field"]
        for item in record["sheet"].get("inventory", []):
            if item.get("sceneEffects", {}).get(field) != effect["tag"]:
                continue
            item.pop(field, None)
            item["sceneEffects"].pop(field)
            if not item["sceneEffects"]:
                item.pop("sceneEffects")
            record["rev"] += 1
    log(c, f"Efeito encerrado · {effect['name']} · {reason}")


EFFECT_KINDS = ("scene", "round-end", "rounds", "turn-end", "next-end", "sustain", "manual")


def register_effect(c, s, data, unit, sheet=None):
    check(s and s["status"] == "live" and s["kind"] != "Interlúdio", "Inicie uma cena de combate ou investigação.")
    kind = data["kind"]
    check(kind in EFFECT_KINDS)
    if s.get("roundMode") == "manual":
        check(kind in ("scene", "manual"), "No combate manual, escolha duração de cena ou encerramento manual.")
    if kind == "round-end":
        check(s["round"], "Comece as rodadas antes de usar essa duração.")
    if kind not in ("scene", "manual", "round-end"):
        check(s["kind"] == "Combate" and unit in s["units"] and s["round"],
              "Essa duração exige um participante nas rodadas do combate.")
    count = s.get("turnCounts", {}).get(unit, 0)
    if kind == "turn-end":
        check(s["current"] == unit, "Escolha o participante do turno atual.")
    effects = c.setdefault("effects", {})
    check(len(effects) < 100, "Encerre efeitos antigos antes de adicionar mais.")
    if kind == "sustain":
        flow = sheet and sheet["nex"] >= 60 and any(
            power.get("name") == "Fluxo de Poder" and not power.get("homebrew")
            and (power.get("learnedNex") or 5) <= sheet["nex"] for power in sheet.get("addedAbilities", [])
        )
        check(sum(item["unit"] == unit and item["kind"] == "sustain" for item in effects.values()) < (2 if flow else 1),
              "Encerre um ritual sustentado antes de registrar outro.")
    key = uid()
    effect = dict(id=key, scene=s["id"], unit=unit, name=text(data["name"], 120), kind=kind,
                  target=text(data.get("target", ""), 160, False), notes=text(data.get("notes", ""), 600, False),
                  public=data.get("public") is True, due=False)
    if kind == "round-end":
        effect["until"] = s["round"]
    elif kind == "rounds":
        effect["until"] = count + number(data["rounds"], 1, 999)
    elif kind in ("turn-end", "next-end"):
        effect["until"] = count + int(kind == "next-end")
    if data.get("ref"):
        effect["ref"] = text(data["ref"], 80)
    if data.get("originUse"):
        origin_use = text(data["originUse"], 120)
        check(sheet and sheet.get("originUse") == origin_use)
        effect["originUse"] = origin_use
    if data.get("vision") is True:
        check(sheet and sheet.get("visionUsed") is True)
        effect["vision"] = True
    if data.get("tag"):
        field = data["field"]
        tag = text(data["tag"], 80)
        check(field in ("atroz", "weaponRitual") and sheet and any(
            item.get("sceneEffects", {}).get(field) == tag for item in sheet.get("inventory", [])
        ))
        effect.update(tag=tag, field=field)
    effects[key] = effect
    log(c, "Efeito registrado · " + effect["name"])


def scene_effects(c, s, unit=None):
    return [(key, effect) for key, effect in c.get("effects", {}).items()
            if effect["scene"] == s["id"] and (unit is None or effect["unit"] == unit)]


def start_turn(c, s):
    key = s["current"]
    opened = s.setdefault("opened", {})
    if opened.get(key, [0])[0] == s["round"]:
        return
    s["turnSerial"] = s.get("turnSerial", 0) + 1
    opened[key] = [s["round"], s["turnSerial"]]
    counts = s.setdefault("turnCounts", {})
    counts[key] = counts.get(key, 0) + 1
    for effect_id, effect in scene_effects(c, s, key):
        if effect["kind"] == "rounds" and counts[key] >= effect["until"]:
            remove_effect(c, effect_id, "Duração concluída")
        elif effect["kind"] == "sustain":
            effect["due"] = True
    record = c["agents"].get(key)
    if not record:
        return
    sheet = record["sheet"]
    for resource, label in (("PV", "Morrendo"), ("SAN", "Enlouquecendo")):
        if sheet.get("current", {}).get(resource, sheet["resources"][resource]) != 0:
            continue
        marks = sheet.setdefault("rounds", {}).setdefault(resource, [])
        mark = next((i for i in (1, 2, 3) if i not in marks), None)
        if mark is None:
            continue
        marks.append(mark)
        record["rev"] += 1
        log(c, f"{sheet['name']} · {label} · {len(marks)}/3")


def end_turn(c, s, key, delay=False):
    count = s.get("turnCounts", {}).get(key, 0)
    for effect_id, effect in scene_effects(c, s, key):
        if effect["kind"] == "sustain" and effect["due"]:
            remove_effect(c, effect_id, "Sustentação não paga")
        elif not delay and effect["kind"] in ("turn-end", "next-end") and count >= effect["until"]:
            remove_effect(c, effect_id, "Fim do turno")


def control_effect(c, d, gm):
    cmd = d["action"]
    s = c["scenes"].get(c["active"])
    if cmd == "effect-add":
        if not gm:
            raise PermissionError
        unit = d.get("unit") or ""
        check(not unit or unit in c["agents"] or (s and unit in s.get("units", {})))
        register_effect(c, s, d, unit, c["agents"].get(unit, {}).get("sheet"))
        return
    effect = c.get("effects", {})[d["effect"]]
    unit = effect["unit"]
    record = c["agents"].get(unit)
    owner = record and record["owner"] == d["_actor"]
    if not gm and not owner:
        raise PermissionError
    if cmd == "effect-end":
        remove_effect(c, effect["id"], "Encerrado na mesa")
        return
    if not owner and record and not record.get("gm_edit", True):
        raise PermissionError
    check(s and s["id"] == effect["scene"] and s.get("current") == unit and effect["due"],
          "Só é possível sustentar no início do turno do conjurador.")
    check(not s.get("paused"), "Retome o combate antes de sustentar.")
    if record:
        clock = effort_clock(s, unit)
        spend_effort(c, s, unit, {**clock, "cost": 1, "minimum": 1})
        sheet = record["sheet"]
        balance = sheet.get("current", {}).get("PE", sheet["resources"]["PE"])
        sheet.setdefault("current", {})["PE"] = balance - 1
        record["rev"] += 1
    effect["due"] = False
    log(c, f"Sustentado · {effect['name']} · 1 PE")


def next_round(c, s):
    for key, effect in scene_effects(c, s):
        if effect["kind"] == "round-end" and s["round"] >= effect["until"]:
            remove_effect(c, key, "Fim da rodada")
    s["round"] += 1
    s["done"] = []
    s["effort"] = {}


def advance_test_round(test):
    test["round"] += 1
    test["done"] = []
    test["aid"] = {}


def extended_test(c, s, d):
    tests = s.setdefault("tests", {})
    cmd = d["action"]
    if cmd == "extended-add":
        check(len(tests) < 50)
        goal = number(d["goal"], 3, 7)
        check(goal in (3, 5, 7))
        units = d["participants"]
        check(isinstance(units, list) and units and len(units) == len(set(units)) and all(k in c["agents"] for k in units))
        key = uid()
        tests[key] = dict(id=key, name=text(d["name"], 100), goal=goal, dt=number(d["dt"], 1),
                          skill=text(d.get("skill", ""), 90, False), rising=d.get("rising") is True,
                          penalty=number(d.get("penalty", 0), 0, 99), participants=units, round=1,
                          success=0, failures=0, done=[], used=[], aid={}, aidSkills=[], rolls=[], status="open")
        log(c, "Teste estendido · " + tests[key]["name"])
        return
    test = tests[d["test"]]
    check(test["status"] == "open", "O teste estendido já foi concluído.")
    if cmd == "extended-end":
        test["status"] = "cancelled"
        log(c, "Teste estendido encerrado · " + test["name"])
        return
    if cmd == "extended-next":
        check(test["done"], "Registre pelo menos um teste na rodada.")
        advance_test_round(test)
        return
    unit = d["unit"]
    check(unit in test["participants"] and unit not in test["done"], "Este agente já participou da rodada.")
    if cmd == "extended-aid":
        target = d["target"]
        check(target != unit and target in test["participants"] and target not in test["done"],
              "Escolha outro agente que ainda vai agir nesta rodada do teste.")
        skill = text(d["skill"], 90)
        normalized = skill.casefold()
        check(normalized not in test.get("aidSkills", []) and (test["skill"] or normalized not in test["used"]),
              "Escolha uma perícia que ainda não foi usada na ajuda ou no teste aberto.")
        total = number(d["value"])
        bonus = max(0, total // 10)
        aid = test.setdefault("aid", {})
        aid[target] = aid.get(target, 0) + bonus
        test.setdefault("aidSkills", []).append(normalized)
        test["done"].append(unit)
        name = c["agents"][unit]["sheet"]["name"]
        log(c, f"{test['name']} · Ajuda de {name} · {skill} · {total} vs. DT 10 · +{bonus}")
        return
    skill = test["skill"] or text(d["skill"], 90)
    normalized = skill.casefold()
    check(normalized not in test.get("aidSkills", []), "Uma perícia usada para ajudar não pode ser reutilizada.")
    check(test["skill"] or normalized not in test["used"], "No teste aberto, use uma perícia diferente.")
    dt = test["dt"] + (2 * len(test["rolls"]) if test["rising"] else 0)
    total = number(d["value"]) + test.get("aid", {}).get(unit, 0) + number(d.get("help", 0), 0, 99) - test["failures"] * test["penalty"]
    outcome = d.get("outcome", "normal")
    check(outcome in ("normal", "success", "failure"))
    passed = total >= dt if outcome == "normal" else outcome == "success"
    test["success" if passed else "failures"] += 1
    test["done"].append(unit)
    test["used"].append(normalized)
    name = c["agents"][unit]["sheet"]["name"]
    test["rolls"].append(dict(round=test["round"], name=name, skill=skill, dt=dt, total=total, success=passed))
    if test["success"] >= test["goal"]:
        test["status"] = "success"
    elif test["failures"] >= 3:
        test["status"] = "failure"
    elif set(test["done"]) == set(test["participants"]):
        advance_test_round(test)
    log(c, f"{test['name']} · {name} · {skill} · {total} vs. DT {dt} · {'Sucesso' if passed else 'Falha'}")


def advance(c, s):
    s["current"] = None
    if not s["round"] or not s["units"] or s.get("roundMode") == "manual":
        return
    for _ in range(2):
        for key in order(s):
            u = s["units"][key]
            if u["first"] <= s["round"] and key not in s["done"]:
                check(u["value"] is not None, "Informe a iniciativa de quem entrou na luta.")
                s["current"] = key
                u["waiting"] = False
                start_turn(c, s)
                return
        next_round(c, s)


def combat(c, s, d, gm):
    cmd, units, key = d["action"], s["units"], d.get("unit")
    if cmd == "initiative":
        if not gm and (key not in c["agents"] or c["agents"][key]["owner"] != d["_actor"]):
            raise PermissionError
        initiative(c, s, key, d.get("value"), gm)
        if s["round"]:
            break_ties(c, s)
        return
    if not gm:
        raise PermissionError
    if cmd == "threat":
        threat(s, d)
    elif cmd == "include":
        add_agent(s, c["agents"][key])
    elif cmd == "exclude":
        removed = units.pop(key)
        for effect_id, effect in scene_effects(c, s, key):
            if effect["kind"] not in ("scene", "manual"):
                remove_effect(c, effect_id, "Participante removido")
        if removed.get("enemy") and not s["round"]:
            for other in units.values():
                if other.get("enemy"):
                    other["value"] = None
        if key == s["current"]:
            advance(c, s)
    elif cmd == "pause":
        s["paused"] = not s["paused"]
    elif cmd == "surprise":
        check(not s["round"])
        units[key]["first"] = 2 if units[key]["first"] == 1 else 1
    elif cmd == "rollAll":
        for k, u in units.items():
            if u["value"] is None and u.get("info", {}).get("Iniciativa") != "Manual":
                initiative(c, s, k, None, gm)
        break_ties(c, s)
    elif cmd == "begin" and s.get("roundMode") == "manual":
        check(not s["round"])
        s["round"] = 1
    elif cmd == "manual-turn" and s.get("roundMode") == "manual":
        check(s["round"] and not s["paused"] and key in units, "Escolha um participante da rodada.")
        if s["current"] and s["current"] != key and s["current"] not in s["done"]:
            s["done"].append(s["current"])
        s["current"] = key
    elif cmd == "manual-round" and s.get("roundMode") == "manual":
        check(s["round"] and not s["paused"], "Inicie ou retome o combate.")
        s.update(round=s["round"] + 1, current=None, done=[])
    elif cmd == "begin":
        check(not s["round"] and units and all(u["value"] is not None for u in units.values()),
              "Preencha todas as iniciativas antes de começar.")
        break_ties(c, s)
        s["round"] = 1
        advance(c, s)
    elif cmd in ("next", "delay", "resume"):
        check(s.get("roundMode") != "manual", "Escolha o turno manualmente.")
        check(s["round"] and not s["paused"], "Retome o combate primeiro.")
        check(all(u["value"] is not None for u in units.values()), "Resolva a iniciativa dos novos participantes.")
        current = s["current"]
        if cmd == "next":
            if current:
                end_turn(c, s, current)
                s["done"].append(current)
            advance(c, s)
        elif cmd == "delay":
            u = units[current]
            minimum = -u["bonus"]
            value = minimum if d.get("value") is None else d["value"]
            end_turn(c, s, current, delay=True)
            u.update(value=number(value, minimum, u["value"] - 1), delayed=True,
                     waiting=d.get("value") is None, group=uid())
            advance(c, s)
        else:
            u = units[key]
            check(u.get("waiting") and current)
            u.update(value=units[current]["value"], waiting=False)
            s["current"] = key
            start_turn(c, s)
    elif cmd == "use":
        u = units[key]
        check(not u.get("agent"))
        name = text(d["label"], 160)
        formula = text(d.get("formula", ""), 50, False).replace(" ", "").lower()
        result = ""
        if formula:
            match = re.fullmatch(r"([0-9]{1,2})d(2|3|4|6|8|10|12|20|100)([+-][0-9]{1,3})?", formula)
            check(match, "Use uma expressão como 2d20+5 ou 1d6.")
            count, sides, bonus = match.groups()
            attempts = number(d.get("attempts", 1), 1, 12)
            threshold = number(d.get("threshold", 20), 1, 20)
            results = []
            result_fn = sum
            if d.get("test"):
                result_fn = min if d.get("lowest") else max
            for _ in range(attempts):
                dice = [randbelow(int(sides)) + 1 for _ in range(number(int(count), 1, 60))]
                total = result_fn(dice) + int(bonus or 0)
                critical = " (ameaça de crítico)" if d.get("attack") and max(dice) >= threshold else ""
                results.append(f"{dice} → {total}{critical}")
            result = f" · {formula} " + " / ".join(results)
        log(c, f"{u['name']} · {name}{result}")
    else:
        raise ValueError("Ação de combate inválida.")
    s["step"] += 1


def discover(s, index=None, choice=None):
    points = s["points"] if index is None else [s["points"][number(index, 0, len(s["points"])-1)]]
    for point in points:
        n = len(point["found"])
        if n < len(point["clues"]):
            if choice is not None:
                chosen = number(choice, n, len(point["clues"])-1)
                point["clues"].insert(n, point["clues"].pop(chosen))
            clue = point["clues"][n]
            point["found"].append(clue)
            return clue
    return "Todas as pistas já foram encontradas."


def investigate(c, s, d):
    key = d["unit"]
    check(key not in s["done"] and not s["expired"], "Turno indisponível.")
    name = c["agents"][key]["sheet"]["name"]
    mode = d["mode"]
    check(mode in ("Procurar pistas", "Facilitar investigação", "Ajudar", "Habilidade ou item"))
    result = text(d.get("skill", ""), 150, False) or "Ação do agente"
    if mode in ("Procurar pistas", "Facilitar investigação"):
        search = mode == "Procurar pistas"
        extra = 2 if search and key in s["helped"] else 0
        if extra:
            s["helped"].remove(key)
        dt = number(d["dt"], 1, 999 if search else 25)
        total = None if d.get("impossible") else number(d["value"]) + extra
        result += f" · {total} vs. DT {dt}" if total is not None else " · Sem teste"
        if total is not None and total >= dt:
            if search:
                result += " · " + discover(s, d["point"], d.get("clue"))
            else:
                s["helped"] = list(set(s["helped"]) | (set(c["agents"]) - {key}))
                result += " · +2 para os aliados"
        elif search and total is not None:
            s["failures"] += 1
            if s["pressure"] and s["failures"] % 3 == 0:
                s["limit"] = max(0, s["limit"] - 1)
    log(c, f"{name} · {mode} · {result}")
    s["done"].append(key)
    if set(c["agents"]) <= set(s["done"]):
        next_round(c, s)
    s["expired"] = s["round"] > s["limit"]
    s["step"] += 1


def plan(c, s, d):
    key, actions = d["unit"], d["actions"]
    check(isinstance(actions, list) and len(actions) <= 2, "Escolha até duas ações.")
    for item in actions:
        check(item in ACTIONS)
        if item in ("Alimentar-se", "Dormir", "Relaxar"):
            check(actions.count(item) == 1, "Refeição, sono e relaxamento não podem ser repetidos.")
    meals = d.get("meals", []) if "Alimentar-se" in actions else []
    check(isinstance(meals, list) and len(meals) <= 2 and all(m in s["meals"] for m in meals))
    check(meals or "Alimentar-se" not in actions, "Escolha um prato disponível.")
    repairs = d.get("repairs", [])
    check(len(repairs) == actions.count("Manutenção") and len(set(repairs)) == len(repairs))
    for i in repairs:
        inventory = c["agents"][key]["sheet"].get("inventory", [])
        number(i, 0, len(inventory)-1)
        check(inventory[i].get("broken") and inventory[i].get("hp") == 0 and inventory[i].get("maxHp"),
              "Selecione um objeto quebrado com PV máximos definidos.")
    reviews = d.get("reviews", [])
    check(len(reviews) == actions.count("Revisar caso"))
    for r in reviews:
        old = c["scenes"][r["id"]]
        check(old["kind"] == "Investigação" and old["status"] == "ended")
        text(r["skill"], 150)
        number(r["value"])
    names = [c["agents"][key]["sheet"]["inventory"][i]["name"] for i in repairs]
    if "previous" in d and d["previous"] != s["plans"].get(key):
        raise RuntimeError("As ações desse agente mudaram. Feche e reabra o interlúdio.")
    s["plans"][key] = dict(actions=actions, meals=meals, repairs=repairs, repairNames=names, reviews=reviews)
    s["step"] += 1


def recovery(c, s):
    plans = s["plans"]
    chef = any("Alimentar-se" in p["actions"] and c["agents"][k]["sheet"].get("origin") == "Chef"
               and not c["agents"][k]["sheet"].get("homebrew") for k, p in plans.items())
    relaxing = sum("Relaxar" in p["actions"] for p in plans.values())
    previews = {}
    for key, p in plans.items():
        a = c["agents"][key]["sheet"]
        acts = p["actions"]
        meals = p["meals"][:2 if chef else 1]
        origin = "" if a.get("homebrew") else a.get("origin")
        level = 20 if a["nex"] == 99 else a["nex"] // 5
        limit = 1 if a["nex"] == 0 else level + int(origin == "Universitário") + int(origin == "Revoltado" and a.get("solo") is True)
        factor = REST[s["rest"]]
        gain = dict(PV=0, PE=0, SAN=0)
        if "Dormir" in acts:
            gain["PV"] = int(limit * (factor + meals.count("Nutritivo")))
            gain["PE"] = int(limit * (factor + meals.count("Energético")))
        if "Relaxar" in acts:
            gain["SAN"] = int(limit * factor) + relaxing + 2 * meals.count("Favorito")
        for field in gain:
            maximum = a["resources"][field]
            current = a.get("current", {}).get(field, maximum)
            gain[field] = min(gain[field], max(0, maximum - current))
        previews[key] = dict(gain=gain, review=5 * meals.count("Rápido"), chef=chef)
    return previews


def apply_rest(c, s, d):
    s["results"] = recovery(c, s)
    for key, p in s["plans"].items():
        record = c["agents"][key]
        a = record["sheet"]
        result = s["results"][key]
        current = a.setdefault("current", {})
        for field, gain in result["gain"].items():
            current[field] = current.get(field, a["resources"][field]) + gain
        for action, stat in (("Exercitar-se", "Vigor"), ("Ler", "Intelecto")):
            pool = a.setdefault("interlude", {})
            pool[stat] = min(a["attributes"][stat], pool.get(stat, 0) + p["actions"].count(action))
        for i, expected in zip(p["repairs"], p["repairNames"]):
            check(i < len(a["inventory"]) and a["inventory"][i]["name"] == expected,
                  "O inventário mudou. Escolha novamente o item da manutenção.")
            item = a["inventory"][i]
            check(item.get("broken") and item.get("maxHp"), "Revise a manutenção do objeto.")
            item.update(broken=False, repaired=True, hp=item["maxHp"])
        for i, review in enumerate(p["reviews"]):
            dt = number(d["dts"][key][i], 1)
            total = review["value"] + result["review"]
            clue = discover(c["scenes"][review["id"]]) if total >= dt else "Falha"
            log(c, f"{a['name']} · Revisão · {review['skill']} · {total} vs. DT {dt} · {clue}")
        record["rev"] += 1
        log(c, f"{a['name']} · " + " · ".join(f"+{v} {k}" for k, v in result["gain"].items()))


def command(c, d, gm):
    cmd = d["action"]
    if cmd == "scene" and gm:
        s = scene({"roundMode": c.get("roundMode", "automatic"), **d})
        c["scenes"][s["id"]] = s
        return
    s = c["scenes"][d["scene"]]
    if cmd == "scene-order" and gm:
        check(s["status"] == "planned", "Só cenas planejadas podem mudar de posição.")
        keys = list(c["scenes"])
        planned = [key for key in keys if c["scenes"][key]["status"] == "planned"]
        position = planned.index(s["id"])
        offset = number(d["offset"], -1, 1)
        check(offset and 0 <= position + offset < len(planned), "A cena já está nessa extremidade.")
        first, second = keys.index(s["id"]), keys.index(planned[position + offset])
        keys[first], keys[second] = keys[second], keys[first]
        c["scenes"] = {key: c["scenes"][key] for key in keys}
        return
    if cmd == "start" and gm:
        check(not c["active"] and s["status"] == "planned", "Já existe uma cena ativa ou encerrada.")
        c["active"] = s["id"]
        s["status"] = "live"
        if s["kind"] == "Combate":
            for a in c["agents"].values():
                add_agent(s, a)
        elif s["kind"] == "Investigação":
            s["round"] = 1
        if s["kind"] == "Combate":
            for record in c["agents"].values():
                if record["sheet"].pop("rounds", None):
                    record["rev"] += 1
        log(c, "Início · " + s["name"])
        return
    if gm and cmd == "threat" and s["status"] == "planned" and s["kind"] == "Combate":
        threat(s, d)
        return
    check(c["active"] == s["id"], "Esta cena não está ativa.")
    if cmd not in ("initiative", "plan") and d.get("step") != s["step"]:
        raise RuntimeError("A cena mudou. Confira a nova rodada antes de continuar.")
    if cmd == "turn-undo" and gm:
        undo = c.pop("turnUndo", None)
        check(undo and undo["scene"]["id"] == s["id"], "A cena mudou depois do avanço.")
        previous = undo["scene"]
        for key, unit in previous["units"].items():
            if s["units"][key].get("photo"):
                unit["photo"] = s["units"][key]["photo"]
        c["scenes"][s["id"]] = {**previous, "step": s["step"] + 1}
        c["effects"] = undo["effects"]
        c["log"] = undo["log"]
        for key, sheet in undo["sheets"].items():
            record = c["agents"][key]
            record.update(sheet=sheet, rev=record["rev"] + 1)
        log(c, "Avanço desfeito · " + s["name"])
    elif cmd == "end" and gm:
        if s["kind"] == "Interlúdio":
            apply_rest(c, s, d)
        for key, effect in scene_effects(c, s):
            if effect["kind"] != "manual":
                remove_effect(c, key, "Fim da cena")
        for test in s.get("tests", {}).values():
            if test["status"] == "open":
                test["status"] = "cancelled"
        s["status"], c["active"] = "ended", None
        log(c, "Fim · " + s["name"])
    elif cmd in ("extended-add", "extended-roll", "extended-aid", "extended-next", "extended-end") and gm and s["kind"] != "Interlúdio":
        extended_test(c, s, d)
        s["step"] += 1
    elif s["kind"] == "Combate":
        if gm and cmd in ("begin", "next", "delay", "resume", "manual-turn", "manual-round"):
            snapshot = deepcopy(dict(scene=s, effects=c.get("effects", {}), log=c["log"]))
            for unit in snapshot["scene"]["units"].values():
                unit.pop("photo", None)
            before = {key: (record["rev"], deepcopy(record["sheet"])) for key, record in c["agents"].items()}
            combat(c, s, d, gm)
            snapshot["sheets"] = {key: sheet for key, (rev, sheet) in before.items() if c["agents"][key]["rev"] != rev}
            c["turnUndo"] = snapshot
        else:
            combat(c, s, d, gm)
    elif cmd == "investigate" and gm and s["kind"] == "Investigação":
        investigate(c, s, d)
    elif cmd == "plan" and s["kind"] == "Interlúdio":
        if not gm and c["agents"][d["unit"]]["owner"] != d["_actor"]:
            raise PermissionError
        plan(c, s, d)
    else:
        raise PermissionError
