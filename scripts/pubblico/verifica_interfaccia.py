# -*- coding: utf-8 -*-
"""
Giro di verifiche dell'interfaccia del sito pubblico, in un browser vero (Playwright + Edge).

    python scripts/pubblico/verifica_interfaccia.py --base http://localhost:3100 --axe <percorso di axe.min.js>

Serve il sito avviato (pnpm dev:pubblico) e axe-core scaricato a parte (npm install axe-core).
Il modulo di contatto si prova con un backend finto: nessuna richiesta parte davvero.
Esce con codice 1 se un controllo fallisce.
"""
import argparse
import json
import re
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

LARGHEZZE = {"320": (320, 640), "375": (375, 740), "390": (390, 844), "1366": (1366, 900)}
PAGINE = [
    "/", "/percorso", "/risultati?s=autonomo&o=lungo&r=alto",
    "/risultati?s=dipendente&o=medio&r=medio&c=agricoltura-operai-impiegati-contoterzisti-aziende-cooperative-consorzi-agrari&tfr=1",
    "/classifica", "/fondi", "/fondo/fpn-1-crescita", "/contatto", "/privacy", "/non-esiste",
]
TAG_AXE = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]

esiti = []


def controlla(nome, ok, dettaglio=""):
    esiti.append(ok)
    print(f"  {'ok  ' if ok else 'FALLITO'} {nome}{'' if ok else ' ' + str(dettaglio)}")


def main():
    arg = argparse.ArgumentParser()
    arg.add_argument("--base", default="http://localhost:3100")
    arg.add_argument("--axe", required=True)
    a = arg.parse_args()
    B = a.base.rstrip("/")
    axe = Path(a.axe).read_text(encoding="utf-8")

    with sync_playwright() as p:
        browser = p.chromium.launch(channel="msedge", headless=True)
        errori_console = []

        def nuova_pagina(w, h, mobile):
            ctx = browser.new_context(viewport={"width": w, "height": h}, is_mobile=mobile, has_touch=mobile)
            pg = ctx.new_page()
            pg.on("pageerror", lambda e: errori_console.append(str(e)[:160]))
            # il 503 provocato apposta dal backend finto non e un errore del sito
            pg.on("console", lambda m: errori_console.append(m.text[:160]) if m.type == "error" and "status of 503" not in m.text else None)
            return ctx, pg

        print("== accessibilita (axe) e impaginazione, a quattro larghezze ==")
        for nome, (w, h) in LARGHEZZE.items():
            ctx, pg = nuova_pagina(w, h, w < 800)
            violazioni, scroll, alte = [], [], []
            for url in PAGINE:
                pg.goto(B + url, wait_until="networkidle")
                pg.wait_for_timeout(300)
                if url == "/contatto":
                    pg.get_by_role("button", name="Invia la richiesta").click()
                    pg.wait_for_timeout(150)
                pg.evaluate(axe)
                r = pg.evaluate(f"axe.run(document, {{runOnly: {{type: 'tag', values: {json.dumps(TAG_AXE)}}}}})")
                violazioni += [f"{url} {v['id']} ({len(v['nodes'])})" for v in r["violations"]]
                if pg.evaluate("document.documentElement.scrollWidth > window.innerWidth"):
                    scroll.append(url)
                altezza = pg.evaluate("document.querySelector('header').getBoundingClientRect().height")
                if w < 800 and altezza > 72:
                    alte.append(f"{url}:{altezza:.0f}")
            if w < 800:  # anche con il menu aperto
                pg.goto(B + "/", wait_until="networkidle")
                pg.get_by_role("button", name="Apri il menu").click()
                pg.evaluate(axe)
                r = pg.evaluate(f"axe.run(document, {{runOnly: {{type: 'tag', values: {json.dumps(TAG_AXE)}}}}})")
                violazioni += [f"menu aperto {v['id']}" for v in r["violations"]]
            controlla(f"{nome}px: nessuna violazione di accessibilita su {len(PAGINE)} pagine", not violazioni, violazioni[:6])
            controlla(f"{nome}px: nessuno scorrimento orizzontale", not scroll, scroll)
            if w < 800:
                controlla(f"{nome}px: intestazione compatta (al massimo 72 px)", not alte, alte)
            ctx.close()

        print("== sezione iniziale a tutto schermo (telefono) ==")
        for w, h in ((320, 568), (375, 667), (390, 844), (430, 932)):
            ctx, pg = nuova_pagina(w, h, True)
            pg.goto(B + "/", wait_until="networkidle"); pg.wait_for_timeout(300)
            cima = pg.evaluate("document.getElementById('perche-usarlo').getBoundingClientRect().top")
            controlla(f"{w}x{h}: la striscia '489 comparti' non si vede senza scorrere", cima >= h, f"{cima:.0f} < {h}")
            controlla(f"{w}x{h}: i pulsanti principali sono nella prima schermata",
                      pg.locator("main").get_by_role("link", name="Guarda la classifica").bounding_box()["y"] + 56 <= h)
            freccia = pg.get_by_role("link", name="Scopri di più").bounding_box()
            controlla(f"{w}x{h}: l'invito 'Scopri di più' e interamente visibile", freccia["y"] + freccia["height"] <= h, f"{freccia['y'] + freccia['height']:.0f}")
            if w == 390:
                pg.get_by_role("link", name="Scopri di più").click(); pg.wait_for_timeout(900)
                dopo = pg.evaluate("document.getElementById('perche-usarlo').getBoundingClientRect().top")
                controlla("'Scopri di più' porta alla sezione successiva, sotto l'intestazione", 50 <= dopo <= 120, f"{dopo:.0f}")
            ctx.close()

        print("== intestazione e menu modale (telefono) ==")
        ctx, pg = nuova_pagina(390, 844, True)
        pg.goto(B + "/classifica", wait_until="networkidle")
        menu = pg.get_by_role("button", name="Apri il menu").bounding_box()
        logo = pg.locator("header img").first.bounding_box()
        cta = pg.locator("header").get_by_role("link", name="Parla con un consulente").bounding_box()
        controlla("menu a sinistra, logo al centro, pulsante a destra", menu["x"] < logo["x"] < cta["x"], (menu["x"], logo["x"], cta["x"]))
        centro = logo["x"] + logo["width"] / 2
        controlla("il logo e centrato (scarto sotto i 30 px)", abs(centro - 195) < 30, f"{centro:.0f}")
        controlla("pulsante del consulente e menu sono quadrati e uguali", round(cta["width"]) == round(cta["height"]) == round(menu["width"]) == round(menu["height"]),
                  (cta["width"], cta["height"], menu["width"], menu["height"]))
        bottone = pg.get_by_role("button", name="Apri il menu")
        bottone.focus()
        pg.keyboard.press("Enter")
        controlla("Invio apre il menu come finestra modale", pg.locator("dialog#menu-telefono[open]").count() == 1)
        controlla("il pulsante lo dichiara (aria-expanded)", bottone.get_attribute("aria-expanded") == "true")
        controlla("la pagina sotto non scorre", pg.evaluate("document.documentElement.style.overflow") == "hidden")
        controlla("il menu contiene le tre voci e il pulsante del consulente", pg.locator("#menu-telefono a").count() == 4)
        controlla("la voce della pagina corrente e segnata", pg.locator('#menu-telefono a[aria-current="page"]').inner_text() == "Classifica")
        pg.keyboard.press("Tab")
        controlla("il focus resta dentro il menu", pg.evaluate("document.activeElement.closest('#menu-telefono') !== null"))
        pg.keyboard.press("Escape")
        controlla("Esc chiude il menu", pg.locator("dialog#menu-telefono[open]").count() == 0)
        controlla("...e riporta il focus sul pulsante", pg.evaluate("document.activeElement.getAttribute('aria-controls')") == "menu-telefono")
        controlla("...e la pagina torna a scorrere", pg.evaluate("document.documentElement.style.overflow") == "")
        pg.get_by_role("button", name="Apri il menu").click()
        pg.mouse.click(380, 500)  # fuori dal pannello, sullo sfondo scuro
        controlla("un tocco fuori dal pannello chiude il menu", pg.locator("dialog#menu-telefono[open]").count() == 0)
        pg.get_by_role("button", name="Apri il menu").click()
        pg.locator("#menu-telefono a", has_text="Tutti i fondi").click()
        pg.wait_for_url(re.compile("/fondi$"))
        controlla("cambiando pagina il menu si chiude", pg.locator("dialog#menu-telefono[open]").count() == 0)
        pg.get_by_role("button", name="Apri il menu").click()
        pg.locator('#menu-telefono a[aria-current="page"]').click()
        controlla("anche toccando la voce della pagina in cui si e", pg.locator("dialog#menu-telefono[open]").count() == 0)
        ctx.close()

        print("== pulsante del consulente nell'intestazione ==")
        ctx, pg = nuova_pagina(1366, 900, False)
        pg.goto(B + "/risultati?s=autonomo&o=lungo&r=alto&m=200", wait_until="networkidle")
        href = pg.locator("header").get_by_role("link", name="Parla con un consulente").get_attribute("href")
        controlla("dai risultati porta risposte e provenienza", all(x in href for x in ("s=autonomo", "o=lungo", "r=alto", "da=%2Frisultati")), href)
        controlla("...ma non i valori della stima", "m=200" not in href, href)
        pg.goto(B + "/contatto", wait_until="networkidle")
        controlla("sulla pagina di contatto non rimanda a se stessa", pg.locator("header").get_by_role("link", name="Parla con un consulente").count() == 0)
        ctx.close()

        print("== percorsi tipo, da telefono ==")
        ctx, pg = nuova_pagina(390, 844, True)
        pg.goto(B + "/", wait_until="networkidle")
        pg.locator("main").get_by_role("link", name="Trova il tuo fondo").first.click()
        pg.get_by_label("Lavoro in proprio").check(); pg.get_by_role("button", name="Avanti").click()
        pg.get_by_label("Più di 20 anni").check(); pg.get_by_role("button", name="Avanti").click()
        pg.get_by_label("Accetto anche oscillazioni forti").check(); pg.get_by_role("button", name="Vedi i risultati").click()
        pg.wait_for_url(re.compile("/risultati")); pg.wait_for_timeout(400)
        controlla("autonomo: cinque fondi numerati", pg.locator("ol > li").count() == 5)
        primo = pg.locator("ol > li").first.bounding_box()["y"]
        controlla("il primo fondo compare entro la prima schermata e mezza", primo < 844 * 1.5, f"{primo:.0f}px")
        controlla("la stima e chiusa da telefono", pg.locator("details[open] #stima").count() == 0)
        pg.goto(B + "/percorso", wait_until="networkidle")
        pg.get_by_label("Lavoro come dipendente").check()
        pg.locator("#contratto").select_option(index=1)
        pg.get_by_role("button", name="Avanti").click()
        pg.get_by_label("Tra 10 e 20 anni").check(); pg.get_by_role("button", name="Avanti").click()
        pg.get_by_label("Accetto oscillazioni moderate").check(); pg.get_by_role("button", name="Vedi i risultati").click()
        pg.wait_for_url(re.compile("/risultati")); pg.wait_for_timeout(400)
        controlla("dipendente con contratto: compare il fondo di categoria", pg.get_by_text("Il fondo di categoria del tuo contratto").count() == 1)
        stima = lambda: re.findall(r"([\d.]+)\s?€", pg.locator("main ol").inner_text())[0]
        prima = stima()
        pg.locator("summary", has_text="Quanto potresti accumulare").click()
        pg.get_by_label("Destino al fondo anche il TFR").check(); pg.wait_for_timeout(300)
        controlla("aggiungendo il TFR la stima cresce", int(stima().replace(".", "")) > int(prima.replace(".", "")), f"{prima} -> {stima()}")
        ctx.close()

        print("== modulo di contatto, con un backend finto ==")
        ctx, pg = nuova_pagina(390, 844, True)
        inviate, risposta = [], {"stato": 202}
        def gestore(route, request):
            if request.method == "POST":
                inviate.append(json.loads(request.post_data))
            route.fulfill(status=risposta["stato"], content_type="application/json",
                          body=json.dumps({"esito": "inviata"} if risposta["stato"] == 202 else {"detail": {"codice": "invio_fallito"}}))
        pg.route("**/api/pubblico/contatto", gestore)
        pg.goto(B + "/risultati?s=autonomo&o=lungo&r=alto", wait_until="networkidle")
        pg.locator("header").get_by_role("link", name="Parla con un consulente").click()
        pg.wait_for_url(re.compile("/contatto"))
        pg.get_by_role("button", name="Invia la richiesta").click()
        controlla("modulo vuoto: errori mostrati e nessun invio", pg.locator("[role=alert]").count() >= 3 and not inviate)
        pg.get_by_label("Nome e cognome").fill("Prova Anonima"); pg.get_by_label("Email").fill("prova@example.com")
        pg.get_by_label("Telefono").fill("333 1234567"); pg.get_by_label("Ho letto").check()
        pg.wait_for_timeout(2200)
        pg.get_by_role("button", name="Invia la richiesta").click(); pg.wait_for_timeout(600)
        controlla("invio riuscito", pg.locator("h1").inner_text() == "Richiesta inviata")
        controlla("al consulente arrivano risposte e provenienza", bool(inviate) and inviate[-1]["contesto"].get("s") == "autonomo" and inviate[-1]["origine"] == "/risultati",
                  inviate[-1] if inviate else None)
        risposta["stato"] = 503
        pg.goto(B + "/contatto", wait_until="networkidle")
        pg.get_by_label("Nome e cognome").fill("Prova Anonima"); pg.get_by_label("Email").fill("prova@example.com")
        pg.get_by_label("Telefono").fill("333 1234567"); pg.get_by_label("Ho letto").check()
        pg.wait_for_timeout(2200)
        pg.get_by_role("button", name="Invia la richiesta").click(); pg.wait_for_timeout(600)
        controlla("errore del servizio: messaggio chiaro e modulo ancora compilato",
                  "Riprova" in pg.locator("[role=alert]").first.inner_text() and pg.get_by_label("Nome e cognome").input_value() == "Prova Anonima")
        ctx.close()

        controlla("nessun errore in console", not errori_console, errori_console[:4])
        browser.close()

    print(f"\n{sum(esiti)} controlli superati su {len(esiti)}")
    sys.exit(0 if all(esiti) else 1)


if __name__ == "__main__":
    main()
