"""Generate a native Home Assistant package and dashboard for two Hörwelt devices."""
import argparse
import json
import re
from pathlib import Path


PREFIX = re.compile(r"[A-Za-z0-9_-]+(?:/[A-Za-z0-9_-]+)+")
PACKAGE = re.compile(r"[a-zA-Z][\w]*(?:\.[a-zA-Z][\w]*)+", re.ASCII)
PLAYER = re.compile(r"media_player\.[a-z0-9_]+")
WEEK = "Montag,Dienstag,Mittwoch,Donnerstag,Freitag,Samstag,Sonntag".split(",")
ACTIONS = ("limit_minutes", "bonus_add", "blocked", "limits_enabled", "week_profile",
           "travel_until", "category")
SCOPES = {"device": "Hörzeit", "screen": "Bildschirmzeit"}
VIEWS = ("Geräteübersicht", "Zeitverwaltung", "Wochenplanung", "Mediensteuerung",
         "Sprache und Durchsagen", "App-Verwaltung", "Familienkommunikation",
         "Nutzungsstatistik", "System und Diagnose")
QUICK = ("Das Essen ist fertig.", "Bitte Zähne putzen.", "Zeit zum Schlafen.",
         "Bitte nach unten kommen.", "Noch zehn Minuten.", "Bitte das Hörspiel beenden.")


def validate(devices):
    if not isinstance(devices, list) or len(devices) != 2:
        raise ValueError("Genau zwei Geräte konfigurieren")
    for d in devices:
        if not PREFIX.fullmatch(d["prefix"]) or not PLAYER.fullmatch(d["player"]):
            raise ValueError("Ungültiges MQTT-Präfix oder media_player-ID")
        if not d["name"].strip() or len(d["name"]) > 64:
            raise ValueError("Gerätename fehlt oder ist zu lang")
        if any(not PACKAGE.fullmatch(pkg) or not name.strip()
               for pkg, name in d["apps"].items()):
            raise ValueError("Ungültiges App-Paket oder fehlender App-Name")
    for key in ("prefix", "player"):
        if devices[0][key] == devices[1][key]:
            raise ValueError("Beide Geräte brauchen getrennte " + key)
    if any(d["prefix"].startswith(other["prefix"] + "/")
           for d, other in (devices, devices[::-1])):
        raise ValueError("MQTT-Gerätepräfixe dürfen sich nicht überschneiden")


def expr(expression):
    return "{{ " + expression + " }}"


def literal(value):
    return json.dumps(value, ensure_ascii=False)


def action(service, **data):
    return {"action": service, "data": data}


def button(label, service, **data):
    return {"type": "button", "name": label, "show_icon": False,
            "tap_action": {"action": "perform-action", "perform_action": service, "data": data}}


def entities(label, *rows):
    return {"type": "entities", "title": label, "entities": list(rows)}


def column(*cards):
    return {"type": "vertical-stack", "cards": list(cards)}


def row(entity, name, attribute=None):
    if attribute:
        return {"type": "attribute", "entity": entity, "attribute": attribute, "name": name}
    return {"entity": entity, "name": name}


def input_card(label, *items):
    return entities(label, *(kind + ".h1_" + key for kind, key in items))


def stop(reason):
    return {"stop": reason, "error": True}


def sensor(sensors, d, slug, label, suffix, field=None, attributes=(), total=False, expire=30):
    key = "h1_" + slug
    topic = d["prefix"] + "/" + suffix
    entry = {
        "name": label, "default_entity_id": "sensor." + key,
        "unique_id": d["prefix"] + ":" + key, "state_topic": topic,
        "value_template": expr(field or "'empfangen'"), "expire_after": expire,
    }
    if suffix != "availability":
        entry["availability_topic"] = d["prefix"] + "/availability"
    if attributes:
        mapping = ", ".join(literal(k) + ": " + v for k, v in attributes)
        entry["json_attributes_topic"] = topic
        entry["json_attributes_template"] = expr("{" + mapping + "} | to_json")
    if total:
        entry.update(state_class="total_increasing", unit_of_measurement=total)
    sensors.append(entry)
    return "sensor." + key


def fields(*names):
    return [(name, "value_json.get(" + literal(name) + ")") for name in names]


def command_scripts(routes, players, app_routes):
    recipient = expr("['d1','d2'] if is_state('input_select.h1_target', 'beide') else [states('input_select.h1_target')]")
    form_values = {
        "limit_minutes": expr("states('input_number.h1_limit') | int(-1)"),
        "bonus_add": expr("states('input_number.h1_bonus') | int(-1)"),
        "blocked": expr("'ON' if is_state('input_boolean.h1_blocked', 'on') else 'OFF'"),
        "limits_enabled": expr("'ON' if is_state('input_boolean.h1_enabled', 'on') else 'OFF'"),
        "week_profile": expr("states('input_text.h1_week') ~ '|' ~ states('input_text.h1_windows')"),
        "travel_until": expr("now().strftime('%Y-%m-%d') if states('input_text.h1_travel') == 'heute' else states('input_text.h1_travel')"),
        "category": expr("states('input_select.h1_category')"),
    }
    return {
        "h1_policy": {"alias": "Hörwelt: Regelauftrag mit Bestätigung", "mode": "queued", "sequence": [
            {"variables": {"route": expr("(" + literal(routes) + ").get(device ~ ':' ~ scope)"),
                           "request_id": expr("now().strftime('%Y%m%d%H%M%S%f') ~ '-' ~ device")}},
            {"if": [expr("route is none or action not in " + literal(ACTIONS))],
             "then": [stop("Gerät, Regelbereich oder Aktion unbekannt")]},
            {"variables": {"rev": expr("states(route[2]) | int(-1)"), "day": expr("state_attr(route[2], 'day')")}},
            {"if": [expr("rev | int(-1) < 0 or day is not string")],
             "then": [action("persistent_notification.create", title="Hörwelt", message="Kein aktueller Regelstand. Auftrag wurde nicht gesendet."),
                      stop("Gerät offline oder App nicht freigegeben")]},
            {"if": [expr("action == 'week_profile' and (baseline | default('')).split(':')[:2] == [device, scope] and "
                         "(baseline.split(':')[2] | int(-1)) != (rev | int(-1))")],
             "then": [stop("Wochenplan wurde inzwischen am Gerät geändert. Quellplan neu laden.")]},
            action("mqtt.publish", topic=expr("route[0] ~ '/set/policy'"), qos=1, retain=False,
                   payload=expr("dict(v=1, scope=route[1], package=scope if route[1] == 'app' else '', "
                                "action=action, value=value | string, revision=rev | int, day=day, "
                                "request_id=request_id, issued_ms=(as_timestamp(now()) * 1000) | int) | to_json")),
            {"wait_template": expr("state_attr(route[3], 'request_id') == request_id"), "timeout": 12, "continue_on_timeout": True},
            {"if": [expr("not wait.completed or state_attr(route[3], 'confirmed') != true")],
             "then": [action("persistent_notification.create", title="Hörwelt: Regelauftrag nicht bestätigt",
                             message=expr("device ~ ': ' ~ (state_attr(route[3], 'error') | default('Abgelehnt', true) if wait.completed else 'Keine Rückmeldung. Aktuellen Stand prüfen.')")),
                      stop("Keine Übernahmebestätigung")]},
            {"wait_template": expr("states(route[2]) | int(-1) >= state_attr(route[3], 'revision') | int(0)"),
             "timeout": 8, "continue_on_timeout": False},
            {"if": [expr("action == 'week_profile' and (baseline | default('')).split(':')[:2] == [device, scope]")],
             "then": [action("input_text.set_value", entity_id="input_text.h1_week_baseline",
                             value=expr("device ~ ':' ~ scope ~ ':' ~ state_attr(route[3], 'revision')"))]},
        ]},
        "h1_apply": {"alias": "Hörwelt: Formular senden", "mode": "queued", "sequence": [
            {"variables": {"selected": recipient, "scope": expr("states('input_select.h1_scope')"),
                           "plan_baseline": expr("states('input_text.h1_week_baseline')")}},
            # Render each value as its own HA template. Rendering must not be recursive.
            {"choose": [
                {"conditions": [expr("action == " + literal(name))],
                 "sequence": [{"repeat": {"for_each": expr("selected"), "sequence": [
                     action("script.h1_policy", device=expr("repeat.item"), scope=expr("scope"),
                            action=name, value=value, baseline=expr("plan_baseline")) | {"continue_on_error": True}
                 ]}}]} for name, value in form_values.items()
            ]},
        ]},
        "h1_read_week": {"alias": "Hörwelt: Aktuellen Wochenplan laden", "mode": "single", "sequence": [
            {"variables": {"route": expr("(" + literal(routes) + ").get(states('input_select.h1_source') ~ ':' ~ states('input_select.h1_scope'))")}},
            {"if": [expr("route is none or not has_value(route[2])")], "then": [stop("Quellgerät ohne aktuellen Regelstand")]},
            action("input_text.set_value", entity_id="input_text.h1_week", value=expr("state_attr(route[2], 'weekly_limits')")),
            action("input_text.set_value", entity_id="input_text.h1_windows", value=expr("state_attr(route[2], 'schedule')")),
            action("input_text.set_value", entity_id="input_text.h1_travel", value=expr("state_attr(route[2], 'travel_until')")),
            action("input_text.set_value", entity_id="input_text.h1_week_baseline",
                   value=expr("states('input_select.h1_source') ~ ':' ~ states('input_select.h1_scope') ~ ':' ~ states(route[2])")),
        ]},
        "h1_copy_day": {"alias": "Hörwelt: Einen Tag im Entwurf kopieren", "mode": "single", "sequence": [
            {"variables": {"src": expr("states('input_number.h1_source_day') | int"),
                           "dst": expr("states('input_number.h1_target_day') | int"),
                           "week": expr("states('input_text.h1_week').split(',')"),
                           "windows": expr("states('input_text.h1_windows')")}},
            {"if": [expr("week | length != 7")], "then": [stop("Sieben Tageswerte erforderlich")]},
            {"variables": {"updated": "{% set ns = namespace(windows=[]) %}{% if windows != 'off' %}"
                                      "{% for window in windows.split(';') %}"
                                      "{% if not window.startswith(dst ~ '@') %}{% set ns.windows = ns.windows + [window] %}{% endif %}"
                                      "{% if window.startswith(src ~ '@') %}{% set ns.windows = ns.windows + [dst ~ '@' ~ window.split('@', 1)[1]] %}{% endif %}"
                                      "{% endfor %}{% endif %}{{ ns.windows | join(';') if ns.windows else 'off' }}"}},
            {"if": [expr("updated | length > 255")], "then": [stop("Wochenplan überschreitet 255 Zeichen")]},
            action("input_text.set_value", entity_id="input_text.h1_windows", value=expr("updated")),
            action("input_text.set_value", entity_id="input_text.h1_week",
                   value=expr("(week[:dst-1] + [week[src-1]] + week[dst:]) | join(',')")),
        ]},
        "h1_announce": {"alias": "Hörwelt: Durchsage an Auswahl", "mode": "queued", "sequence": [
            {"variables": {"devices": expr("selected_device | default(states('input_select.h1_target'))"),
                           "message": expr("message | default(states('input_text.h1_message')) | trim")}},
            {"variables": {"players": expr("(" + literal(players) + ").get(devices, [])")}},
            {"if": [expr("players | length == 0 or message | length < 1 or message | length > 200")],
             "then": [stop("Empfänger fehlt oder Text enthält nicht 1 bis 200 Zeichen")]},
            {"repeat": {"for_each": expr("players"), "sequence": [
                action("hoerwelt.announce", entity_id=expr("repeat.item"), text=expr("message"),
                       volume=expr("states('input_number.h1_announce_volume') | int(60)"),
                       beep=expr("is_state('input_boolean.h1_beep', 'on')")) | {"continue_on_error": True}
            ]}},
        ]},
        "h1_announce_stop": {"alias": "Hörwelt: Durchsage abbrechen", "sequence": [
            {"variables": {"players": expr("(" + literal(players) + ").get(states('input_select.h1_target'), [])")}},
            {"repeat": {"for_each": expr("players"), "sequence": [
                action("hoerwelt.stop_announcement", entity_id=expr("repeat.item")) | {"continue_on_error": True}
            ]}},
        ]},
        "h1_open": {"alias": "Hörwelt: Freigegebene App öffnen", "sequence": [
            {"variables": {"topic": expr("(" + literal(app_routes) + ").get(device ~ ':' ~ package)")}},
            {"if": [expr("topic is none")], "then": [stop("App ohne erlaubten HA-Startpfad")]},
            action("mqtt.publish", topic=expr("topic"), payload="PRESS", qos=0, retain=False),
        ]},
        "h1_level": {"alias": "Hörwelt: Gerätepegel setzen", "mode": "queued", "sequence": [
            {"variables": {"device_keys": recipient, "routes": expr(literal({
                key.split(":")[0]: route[0] for key, route in routes.items() if key.endswith(":device")
            })), "value": expr("states('input_number.h1_level') | int(-1)")}},
            {"if": [expr("kind not in ['brightness','volume'] or not 0 <= value | int(-1) <= 100")],
             "then": [stop("Ungültiger Reglerwert")]},
            {"repeat": {"for_each": expr("device_keys"), "sequence": [
                action("mqtt.publish", topic=expr("routes[repeat.item] ~ '/set/' ~ kind"),
                       payload=expr("value | string"), qos=0, retain=False)
            ]}},
        ]},
    }


def install_assist(package, output, players, remaining):
    """Expose only fixed German read/pause intents on shared microphones."""
    sentences = {"language": "de", "intents": {}}
    package["intent_script"] = {}
    for key, (player, rest) in enumerate(zip(players, remaining), 1):
        for suffix, sentence in [("Rest", "wie viel Hörzeit hat Hörwelt "), ("Pause", "pausiere Hörwelt ")]:
            name = "Hoerwelt" + suffix + str(key)
            sentences["intents"][name] = {"data": [{"sentences": [sentence + str(key)]}]}
            if suffix == "Rest":
                speech = ("{% set remaining = state_attr('" + rest + "', 'remaining_seconds') %}"
                          "{% if not has_value('" + rest + "') %}Hörwelt ist nicht erreichbar."
                          "{% elif remaining is none %}Die Hörzeit ist unbegrenzt."
                          "{% else %}Noch {{ remaining // 60 }} Minuten und {{ remaining % 60 }} Sekunden.{% endif %}")
                package["intent_script"][name] = {"speech": {"text": speech}}
            else:
                package["intent_script"][name] = {"action": [
                    {"condition": "template", "value_template": expr("has_value(" + literal(player) + ")")},
                    action("media_player.media_pause", entity_id=player)
                ], "speech": {"text": "Pausieren angefordert."}}
    output["custom_sentences/de/hoerwelt_h1.yaml"] = sentences


def notices(config, key, hearing, screen, battery, cards, player):
    """Send only transitions between verified live states, once per event/day."""
    conditions = {
        "hearing_low": ("Hörzeit wird knapp", hearing, "remaining_seconds", "low"),
        "screen_low": ("Bildschirmzeit wird knapp", screen, "remaining_seconds", "low"),
        "hearing_done": ("Die Hörzeit ist aufgebraucht", hearing, "remaining_seconds", "done"),
        "screen_done": ("Die Bildschirmzeit ist aufgebraucht", screen, "remaining_seconds", "done"),
        "bonus": ("Zusatzzeit wurde freigegeben", hearing, "total_bonus_minutes", "rise"),
        "schedule": ("Die Sperrzeit beginnt", hearing, "block_reasons", "schedule"),
        "battery": ("Der Akku ist fast leer", battery, "percent", "battery"),
    }
    config["input_number"]["h1_" + key + "_warn"] = {
        "name": "Zeitvorwarnung (Min.)", "min": 1, "max": 60, "step": 1
    }
    controls = ["input_number.h1_" + key + "_warn"]
    for event, (label, entity, attribute, test) in conditions.items():
        slug = "h1_" + key + "_" + event
        enabled = "input_boolean." + slug
        saved = "input_text." + slug + "_day"
        text_id = "input_text." + slug
        config["input_boolean"][slug] = {"name": label}
        config["input_text"][slug] = {"name": label + " · Text", "max": 200}
        config["input_text"][slug + "_day"] = {"name": label + " · letztes Datum", "max": 10}
        controls.extend([enabled, text_id])
        voice_allowed = (" and state_attr(" + literal(hearing) + ", 'native_voice_warnings') == false"
                         if event in {"hearing_low", "hearing_done"} else "")
        sources = [entity, screen] if event in {"bonus", "schedule"} else [entity]
        criteria = {
            "low": "before is number and after is number and before > threshold >= after > 0",
            "done": "before is number and after is number and before > 0 and after == 0 "
                    "and 'daily_limit' in trigger.to_state.attributes.get('block_reasons', [])",
            "rise": "before is number and after is number and after > before",
            "schedule": "before is iterable and after is iterable and 'schedule' not in before and 'schedule' in after",
            "battery": "before is number and after is number and before > 15 >= after >= 0",
        }
        config["automation"].append({
            "id": slug, "alias": "Hörwelt " + key + " · " + label, "mode": "queued",
            "triggers": [{"trigger": "state", "entity_id": sources, "attribute": attribute}],
            "conditions": [{"condition": "state", "entity_id": enabled, "state": "on"},
                           {"condition": "template", "value_template": expr(
                               "trigger.from_state is not none and trigger.to_state is not none and "
                               "trigger.from_state.state not in ['unknown','unavailable'] and "
                               "trigger.to_state.state not in ['unknown','unavailable'] and has_value(" + literal(player) + ")" + voice_allowed)}],
            "actions": [
                {"variables": {"before": expr("trigger.from_state.attributes.get(" + literal(attribute) + ")"),
                               "after": expr("trigger.to_state.attributes.get(" + literal(attribute) + ")"),
                               "local_day": expr("state_attr(" + literal(hearing) + ", 'day')"),
                               "threshold": expr("states('input_number.h1_" + key + "_warn') | int(3) * 60")}},
                {"condition": "template", "value_template": expr(
                    "local_day is string and states(" + literal(saved) + ") != local_day and (" + criteria[test] + ")")},
                action("input_text.set_value", entity_id=saved, value=expr("local_day")),
                action("script.h1_announce", selected_device=key,
                       message=expr("states(" + literal(text_id) + ") if has_value(" + literal(text_id) + ") and "
                                    "states(" + literal(text_id) + ") | trim else " + literal(label + "."))),
            ],
        })
    cards.append(entities("Automatische Durchsagen", *controls))


def generate(devices):
    validate(devices)
    config = {kind: {} for kind in ("input_text", "input_number", "input_boolean",
                                    "input_select", "utility_meter")}
    config["automation"] = []
    config["mqtt"] = {"sensor": []}
    sensors = config["mqtt"]["sensor"]
    views = [{"title": title, "path": "h1-" + str(i), "cards": []}
             for i, title in enumerate(VIEWS, 1)]
    cards = [v["cards"] for v in views]
    routes, app_routes, players, hearing_ids = {}, {}, {}, []
    scopes = dict(SCOPES)
    for d in devices:
        scopes.update(d["apps"])

    config["input_select"] = {
        "h1_target": {"name": "Empfänger", "options": ["d1", "d2", "beide"]},
        "h1_source": {"name": "Quellgerät", "options": ["d1", "d2"]},
        "h1_scope": {"name": "Regelbereich oder App-Paket", "options": list(scopes)},
        "h1_category": {"name": "Zeitkategorie", "options": ["hearing", "screen", "exempt"]},
    }
    for key, label, maximum in (
        ("week", "Tageslimits Mo–So (Min.)", 70), ("windows", "Erlaubte Wochenfenster", 255),
        ("travel", "Ferien/Reise bis einschließlich", 10), ("message", "Durchsagetext", 200),
        ("week_baseline", "Revision des geladenen Wochenplans", 252),
    ):
        config["input_text"]["h1_" + key] = {"name": label, "max": maximum}
    for key, label, minimum, maximum in (
        ("limit", "Tageslimit (0 = unbegrenzt)", 0, 1440),
        ("bonus", "Zusatzzeit (Min.)", 1, 1440), ("level", "Zielwert (%)", 0, 100),
        ("announce_volume", "Durchsagelautstärke (%)", 0, 100),
        ("source_day", "Quelltag (1 = Mo)", 1, 7), ("target_day", "Zieltag (1 = Mo)", 1, 7),
    ):
        config["input_number"]["h1_" + key] = {"name": label, "min": minimum, "max": maximum, "step": 1, "mode": "box"}
    config["input_boolean"].update({
        "h1_blocked": {"name": "Manuelle Sperre (Soll)"},
        "h1_enabled": {"name": "Tageslimits aktiv (Soll)"},
        "h1_beep": {"name": "Signalton vor Durchsage"},
    })
    for index in range(1, len(QUICK) + 1):
        config["input_text"]["h1_quick_" + str(index)] = {"name": "Schnelltext " + str(index), "max": 200}

    selection = ("input_select", "target"), ("input_select", "scope")
    controls = [
        input_card("Elternsteuerung (Entwurf)", *selection, ("input_number", "limit"),
                   ("input_number", "bonus"), ("input_boolean", "blocked"), ("input_boolean", "enabled")),
        button("Limit übernehmen", "script.h1_apply", action="limit_minutes"),
        button("Zusatzzeit vergeben", "script.h1_apply", action="bonus_add"),
        button("Manuelle Sperre übernehmen", "script.h1_apply", action="blocked"),
        button("Tageslimit-Hauptschalter übernehmen", "script.h1_apply", action="limits_enabled"),
    ]
    cards[1].append(column(*controls))
    cards[2].append(column(
        {"type": "markdown", "content": "Empfänger: d1 = Hörwelt 1, d2 = Hörwelt 2. "
         "Mo–So: sieben Werte, mit Komma getrennt. 0 = unbegrenzt, - = Standard. "
         "Zeitfenster wie 1@07:00-11:00;1@14:00-19:00, oder off. "
         "Beim Kopieren zwischen Geräten erst Quellplan laden, anschließend Ziel auswählen und speichern. "
         "Ferien/Reise: JJJJ-MM-TT, heute für eine Tagesausnahme oder off."},
        input_card("Wochenplan (Entwurf)", *selection, ("input_select", "source"),
                   ("input_text", "week"), ("input_text", "windows"), ("input_text", "travel"),
                   ("input_number", "source_day"), ("input_number", "target_day")),
        button("Quellplan laden", "script.h1_read_week"),
        button("Tag im Entwurf kopieren", "script.h1_copy_day"),
        button("Wochenplan speichern", "script.h1_apply", action="week_profile"),
        button("Ferien/Reise übernehmen", "script.h1_apply", action="travel_until"),
    ))
    cards[4].append(column(
        input_card("Eltern-Durchsage", ("input_select", "target"), ("input_text", "message"),
                   ("input_number", "announce_volume"), ("input_boolean", "beep")),
        button("Durchsage senden / wiederholen", "script.h1_announce"),
        button("Durchsage abbrechen", "script.h1_announce_stop"),
        input_card("Schnelltexte bearbeiten", *(("input_text", "quick_" + str(i)) for i in range(1, 7))),
        *(button("Schnelltext " + str(i) + " senden", "script.h1_quick", number=i) for i in range(1, 7)),
    ))
    cards[5].append(column(
        input_card("App-Regel", *selection, ("input_select", "category"), ("input_number", "limit"),
                   ("input_number", "bonus"), ("input_boolean", "blocked")),
        *(button(label, "script.h1_apply", action=command) for label, command in (
            ("Kategorie übernehmen", "category"), ("App-Limit übernehmen", "limit_minutes"),
            ("App-Zusatzzeit vergeben", "bonus_add"), ("App-Sperre übernehmen", "blocked"))),
    ))
    cards[8].append(column(
        input_card("Lokale Gerätefunktionen", ("input_select", "target"), ("input_number", "level")),
        button("Helligkeit übernehmen", "script.h1_level", kind="brightness"),
        button("Lautstärke übernehmen", "script.h1_level", kind="volume"),
    ))

    for index, d in enumerate(devices, 1):
        key = "d" + str(index)
        name = d["name"]
        player = d["player"]
        players[key] = [player]
        online = sensor(sensors, d, key + "_connection", "MQTT", "availability", "value", expire=0)
        ack = sensor(sensors, d, key + "_ack", "Regelauftrag", "policy_result",
                     "value_json.request_id if value_json.protocol | default('') == 'h1' else none",
                     fields("request_id", "action", "scope", "confirmed", "revision", "error", "applied"), expire=90)
        current = "(0 <= (as_timestamp(now()) * 1000 - (value_json.reported_at_ms | default(0))) <= 90000)"
        diag = sensor(sensors, d, key + "_diag", "Gerätedaten", "state",
                      "'aktuell' if " + current + " else 'veraltet'",
                      attributes=[(k, "(value_json." + path + " | default(none)) if " + current + " else none") for k, path in (
                          ("percent", "battery.level"), ("charging", "battery.charging"),
                          ("screen", "screen.on"), ("brightness", "screen.brightness"),
                          ("volume", "audio.volume"), ("wifi", "wifi.connected"), ("version", "device.version"))], expire=90)
        report = sensor(sensors, d, key + "_teams", "Teams", "family/teams/state",
                        "'Installiert' if value_json.installed else 'Nicht installiert'",
                        fields("installed", "prepared", "supervised", "screen_exempt", "microphone", "camera", "notifications"))
        scope_ids = {}
        for ordinal, (scope, label) in enumerate({**SCOPES, **d["apps"]}.items()):
            kind = scope if scope in SCOPES else "app"
            slug = key + "_" + (scope if kind != "app" else "app_" + str(ordinal))
            suffix = "media/" + kind + ("/" + scope if kind == "app" else "") + "/state"
            attrs = fields("day", "weekly_limits", "schedule", "travel_until", "category",
                           "limit_minutes", "active_base_minutes", "effective_budget_seconds",
                           "used_seconds", "remaining_seconds", "combined_remaining_seconds",
                           "combined_block_reasons", "block_reasons", "bonus_minutes", "installed",
                           "limits_enabled", "blocked", "last_change_source", "snapshot_ms", "grant_seconds", "total_bonus_minutes",
                           "device_owner", "kiosk_locked", "accessibility", "permission", "foreground_reliable", "native_voice_warnings")
            rest_field = "combined_remaining_seconds" if kind == "app" else "remaining_seconds"
            attrs.append(("remaining_display", "(value_json[" + literal(rest_field) + "] | string ~ ' s') "
                          "if value_json.get(" + literal(rest_field) + ") is number else "
                          "('Unbegrenzt' if " + literal(rest_field) + " in value_json else 'Unbekannt')"))
            sensor_id = sensor(sensors, d, slug, label, suffix, "value_json.revision", attrs)
            scope_ids[scope] = sensor_id
            routes[key + ":" + scope] = [d["prefix"], kind, sensor_id, ack]
            if kind == "app" and scope != "com.microsoft.teams":
                app_routes[key + ":" + scope] = d["prefix"] + "/set/app/" + scope + "/open"
            time_rows = [
                row(sensor_id, "Standardlimit (Min.)", "limit_minutes"),
                row(sensor_id, "Tageslimit heute (Min.)", "active_base_minutes"),
                row(sensor_id, "Verbraucht (Sek.)", "used_seconds"),
                row(sensor_id, "Verbleibend", "remaining_display"),
                row(sensor_id, "Absoluter Bonus (Min.)", "bonus_minutes"),
                row(sensor_id, "Verbleibender Spielraum der Zusatzfreigabe (Sek.)", "grant_seconds"),
                row(sensor_id, "Sperrgründe", "combined_block_reasons" if kind == "app" else "block_reasons"),
            ]
            if kind == "app":
                app_card = entities(name + " · " + label, row(sensor_id, "Eingerichtet", "installed"),
                                    row(sensor_id, "Kategorie", "category"), *time_rows,
                                    row(sensor_id, "Wochenfenster", "schedule"))
                cards[5].append(column(app_card, button("App öffnen", "script.h1_open", device=key,
                                                       package=scope)) if scope != "com.microsoft.teams" else app_card)
            else:
                cards[1].append(entities(name + " · " + label, row(sensor_id, "Limits aktiv", "limits_enabled"), *time_rows))
            cards[2].append(entities(name + " · " + label, row(sensor_id, "Wochentagslimits", "weekly_limits"),
                                     row(sensor_id, "Erlaubte Fenster", "schedule"),
                                     row(sensor_id, "Ferien/Reise bis", "travel_until"),
                                     row(sensor_id, "Wirksames Tageslimit (Min.)", "active_base_minutes"),
                                     row(sensor_id, "Letzte Änderung durch", "last_change_source")))
            counters = (("nutzung", "total_used_seconds", "s"), ("zusatz", "total_bonus_minutes", "min"))
            meters = []
            for counter, field, unit in counters:
                total_id = sensor(sensors, d, slug + "_" + counter, label + " " + counter, suffix,
                                  "value_json." + field, total=unit)
                for cycle, period in (("daily", "Tag"), ("weekly", "Woche"), ("monthly", "Monat")):
                    meter = "h1_" + slug + "_" + counter + "_" + cycle
                    config["utility_meter"][meter] = {"source": total_id, "cycle": cycle, "periodically_resetting": False}
                    meters.append(row("sensor." + meter, counter.capitalize() + " · " + period))
            cards[7].append(entities(name + " · " + label, *meters))

        hearing = scope_ids["device"]
        screen = scope_ids["screen"]
        hearing_ids.append(hearing)
        cards[0].append(column(entities(name, row(online, "MQTT"), row(diag, "Akkustand (%)", "percent"),
                                         row(hearing, "Hörzeit", "remaining_display"),
                                         row(screen, "Bildschirmzeit", "remaining_display")),
                               {"type": "media-control", "entity": player}))
        cards[3].append(column({"type": "media-control", "entity": player},
                               *(button("Öffnen: " + label, "script.h1_open", device=key, package=pkg)
                                 for pkg, label in d["apps"].items()
                                 if pkg != "com.microsoft.teams")))
        cards[4].append(entities(name + " · Rückmeldung", row(player, "Letzter Durchsageauftrag", "hoerwelt_announcement")))
        notices(config, key, hearing, screen, diag, cards[4], player)
        cards[6].append(entities(name, report, row(report, "Vorbereitet", "prepared"),
                                 row(report, "Lokal beaufsichtigt freigegeben", "supervised"),
                                 row(report, "Ausgenommen", "screen_exempt"),
                                 row(report, "Mikrofonrecht", "microphone"), row(report, "Kamerarecht", "camera"),
                                 row(report, "Benachrichtigungsrecht", "notifications")))
        cards[8].append(entities(name, row(online, "MQTT"), row(diag, "Gerätedaten"),
                                 *(row(diag, label, field) for field, label in (
                                     ("charging", "Lädt"), ("wifi", "WLAN verbunden"), ("screen", "Display an"),
                                     ("brightness", "Helligkeit (%)"), ("volume", "Lautstärke (%)"), ("version", "App-Version"))),
                                 row(hearing, "Lock Task aktiv", "kiosk_locked"),
                                 row(hearing, "Device Owner", "device_owner"),
                                 row(hearing, "Accessibility", "accessibility"),
                                 row(hearing, "Medienüberwachung", "permission"),
                                 row(screen, "Vordergrunderkennung bestätigt", "foreground_reliable"),
                                 row(hearing, "Letzter Geräteabgleich (Epoch-ms)", "snapshot_ms"),
                                 row(ack, "Letzter Regelauftrag"), row(ack, "Bestätigt", "confirmed"),
                                 row(ack, "Fehler", "error")))
    players["beide"] = players["d1"] + players["d2"]
    config["script"] = command_scripts(routes, players, app_routes)
    config["script"]["h1_quick"] = {"alias": "Hörwelt: Schnelltext", "sequence": [
        {"if": [expr("number | int(0) not in [1,2,3,4,5,6]")], "then": [stop("Unbekannter Schnelltext")]},
        {"variables": {"message": expr("states('input_text.h1_quick_' ~ number)")}},
        action("script.h1_announce", message=expr("message if message not in ['unknown','unavailable',''] else ("
               + literal(QUICK) + ")[(number | int) - 1]")),
    ]}
    cards[0].insert(0, {"type": "markdown", "content": "d1 = " + devices[0]["name"] + " · d2 = " +
                       devices[1]["name"] + ". Ein fehlender Wert gilt als unbekannt. "
                       "Bei einem aktuellen Zeitstand bedeutet fehlende Restzeit bei unbegrenzter Regel keine Zeitgrenze."})
    cards[6].insert(0, {"type": "markdown", "content": "Das Teams-Pilotfenster wird nur am Gerät im PIN-geschützten Elternmodus erteilt."})
    output = {"hoerwelt_h1_package.yaml": config, "hoerwelt_h1_dashboard.yaml": {"title": "Hörwelt", "views": views}}
    install_assist(config, output, players["beide"], hearing_ids)
    return output


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("devices", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    for name, value in generate(json.loads(args.devices.read_text(encoding="utf-8"))).items():
        target = args.output / name
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(json.dumps(value, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
