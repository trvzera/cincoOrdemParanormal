"""Regras da mesa. As fichas, a ordem e a cena são gravadas na mesma transação."""
import re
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
        s.update(tie=data["tie"], units={}, done=[], current=None, paused=False)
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


def advance(s):
    s["current"] = None
    if not s["round"] or not s["units"]:
        return
    for _ in range(2):
        for key in order(s):
            u = s["units"][key]
            if u["first"] <= s["round"] and key not in s["done"]:
                check(u["value"] is not None, "Informe a iniciativa de quem entrou na luta.")
                s["current"] = key
                u["waiting"] = False
                return
        s["round"] += 1
        s["done"] = []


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
        if removed.get("enemy") and not s["round"]:
            for other in units.values():
                if other.get("enemy"):
                    other["value"] = None
        if key == s["current"]:
            advance(s)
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
    elif cmd == "begin":
        check(not s["round"] and units and all(u["value"] is not None for u in units.values()),
              "Preencha todas as iniciativas antes de começar.")
        break_ties(c, s)
        s["round"] = 1
        advance(s)
    elif cmd in ("next", "delay", "resume"):
        check(s["round"] and not s["paused"], "Retome o combate primeiro.")
        check(all(u["value"] is not None for u in units.values()), "Resolva a iniciativa dos novos participantes.")
        current = s["current"]
        if cmd == "next":
            if current:
                s["done"].append(current)
            advance(s)
        elif cmd == "delay":
            u = units[current]
            minimum = -u["bonus"]
            value = minimum if d.get("value") is None else d["value"]
            u.update(value=number(value, minimum, u["value"] - 1), delayed=True,
                     waiting=d.get("value") is None, group=uid())
            advance(s)
        else:
            u = units[key]
            check(u.get("waiting") and current)
            u.update(value=units[current]["value"], waiting=False)
            s["current"] = key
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
        s["round"] += 1
        s["done"] = []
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
        s = scene(d)
        c["scenes"][s["id"]] = s
        return
    s = c["scenes"][d["scene"]]
    if cmd == "start" and gm:
        check(not c["active"] and s["status"] == "planned", "Já existe uma cena ativa ou encerrada.")
        c["active"] = s["id"]
        s["status"] = "live"
        if s["kind"] == "Combate":
            for a in c["agents"].values():
                add_agent(s, a)
        elif s["kind"] == "Investigação":
            s["round"] = 1
        log(c, "Início · " + s["name"])
        return
    if gm and cmd == "threat" and s["status"] == "planned" and s["kind"] == "Combate":
        threat(s, d)
        return
    check(c["active"] == s["id"], "Esta cena não está ativa.")
    if cmd not in ("initiative", "plan") and d.get("step") != s["step"]:
        raise RuntimeError("A cena mudou. Confira a nova rodada antes de continuar.")
    if cmd == "end" and gm:
        if s["kind"] == "Interlúdio":
            apply_rest(c, s, d)
        s["status"], c["active"] = "ended", None
        log(c, "Fim · " + s["name"])
    elif s["kind"] == "Combate":
        combat(c, s, d, gm)
    elif cmd == "investigate" and gm and s["kind"] == "Investigação":
        investigate(c, s, d)
    elif cmd == "plan" and s["kind"] == "Interlúdio":
        if not gm and c["agents"][d["unit"]]["owner"] != d["_actor"]:
            raise PermissionError
        plan(c, s, d)
    else:
        raise PermissionError
