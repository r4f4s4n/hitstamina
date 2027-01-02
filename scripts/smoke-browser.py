"""Local Chromium regression of Hitstamina 3.0; never requests media."""
import argparse, json, shutil, tempfile, threading, subprocess
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

ROOT=Path(__file__).resolve().parents[1]
class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass

    def do_GET(self):
        # A controlled origin outage makes the offline cache check independent
        # of Chromium's platform-specific offline-network emulation.
        if self.server.origin_unavailable:
            self.send_error(503, 'Test origin unavailable')
            return
        super().do_GET()

def saved(page):
    return json.loads(page.evaluate("localStorage.getItem('hitsterbrainz.v3')"))

def check_layout(page):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), "Horizontal overflow"
    # The wide Hitstamina lockup must not obscure help/navigation at phone widths.
    header = page.locator('.top-inner').bounding_box()
    logo = page.locator('.brand-wordmark')
    expect(logo).to_be_visible()
    assert logo.evaluate('(img)=>img.complete && img.naturalWidth > 0')
    mark = logo.bounding_box()
    controls = page.locator('.top-controls').bounding_box()
    assert mark['x'] >= header['x']-1 and mark['x']+mark['width'] <= controls['x']+1,(mark, controls)
    assert mark['y'] >= header['y']-1 and mark['y']+mark['height'] <= header['y']+header['height']+1,(mark, header)

def check_turn_layout(page):
    check_layout(page)
    info=page.evaluate("""()=>({
      height:document.documentElement.scrollHeight, viewport:innerHeight,
      sections:[...document.querySelectorAll('.timeline-shell > *')].filter(e=>e.getBoundingClientRect().height>0).map(e=>[e.className,Math.round(e.getBoundingClientRect().height)])
    })""")
    assert info['height']<=info['viewport']+1,info
    viewport=page.evaluate("Math.min(innerHeight,visualViewport?.height||innerHeight)")
    assert page.evaluate("document.querySelector('.timeline-shell').scrollHeight <= document.querySelector('.timeline-shell').clientHeight+1"),info
    # A fixed-height shell alone is not proof: every on-screen action must
    # actually fit in the visual viewport, with no clipping at the bottom.
    controls=page.locator('.timeline-shell :is(.game-toolbar,.warmup-controls,.warmup-actions,.round-actions,.music-controls) :is(button,a)')
    for el in controls.all():
        if not el.is_visible(): continue
        r=el.bounding_box()
        assert r and r['y']>=-1 and r['y']+r['height']<=viewport+1,(info,el.inner_text(),r)
    for el in page.locator('.timeline-shell > .timeline-panel').all():
        if not el.is_visible():continue
        r=el.bounding_box()
        assert r['y']+r['height']<=viewport+1,(info,r)
        assert el.evaluate('(e)=>e.scrollHeight<=e.clientHeight+1'),info
        for card in el.locator('.time-card').all():
            if card.is_visible():
                cr=card.bounding_box()
                assert cr['y']>=r['y']-1 and cr['y']+cr['height']<=r['y']+r['height']+1,(info,cr)
                assert card.locator('strong').first.evaluate("(e)=>getComputedStyle(e).textAlign")=='center'
                if 'song-card' in card.get_attribute('class'):
                    assert card.evaluate('(e)=>e.tabIndex')==0, 'Song cards must be reachable for keyboard scrolling'
                    info=card.evaluate("""e=>{
                      const r=e.getBoundingClientRect(), children=[...e.children];
                      const first=children[0].getBoundingClientRect(),last=children.at(-1).getBoundingClientRect();
                      return {allCentered:children.every(c=>getComputedStyle(c).textAlign==='center'),top:first.top-r.top,bottom:r.bottom-last.bottom,overflow:e.scrollHeight>e.clientHeight+1}
                    }""")
                    assert info['allCentered'],info
                    if not info['overflow']:assert abs(info['top']-info['bottom'])<=3,info

def run_game(context,url,tracks,server,axe_path=None,qr_path=None):
    page=context.new_page()
    errors=[]
    page.on("pageerror",lambda e: errors.append(str(e)))
    # Block any external navigation, including media. The only test of external
    # playback is the exact validated destination and encoded QR.
    context.route("https://**/*",lambda route: route.abort())
    page.goto(url)
    expect(page).to_have_title('Hitstamina')
    expect(page.get_by_role('heading',name="¿Qué escuchamos?")).to_be_visible()
    expect(page.get_by_role('button',name='Aa Texto grande')).to_have_count(0)
    expect(page.locator('footer')).to_have_count(0)
    # The real install UI is owned by Chromium. A synthetic browser event
    # verifies our deferred prompt without triggering installation in QA.
    assert page.evaluate("""() => {
        window.qaPromptCalls=0;
        window.qaOfferInstall=()=>{
            const event=new Event('beforeinstallprompt',{cancelable:true});
            event.prompt=async()=>{window.qaPromptCalls++;};
            event.userChoice=Promise.resolve({outcome:'dismissed'});
            window.dispatchEvent(event);
            return event.defaultPrevented;
        };
        return window.qaOfferInstall();
    }""")
    install_button=page.get_by_role('button',name='Instalar app')
    expect(install_button).to_be_visible()
    install_button.click()
    expect(install_button).not_to_be_visible()
    assert page.evaluate('window.qaPromptCalls')==1
    assert page.evaluate('window.qaOfferInstall()')
    expect(install_button).to_be_visible()
    page.evaluate("window.dispatchEvent(new Event('appinstalled'))")
    expect(install_button).not_to_be_visible()
    def axe():
        if not axe_path:return
        page.add_script_tag(path=axe_path)
        issues=page.evaluate("""async()=>{const r=await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','best-practice']}});return r.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,reason:n.failureSummary}))}))}""")
        assert not issues,issues
    def wizard_fits(action):
        check_layout(page)
        assert page.evaluate("document.documentElement.scrollHeight <= innerHeight+1")
        rect=page.get_by_role('button',name=action).bounding_box()
        assert rect['y']>=0 and rect['y']+rect['height']<=page.viewport_size['height']+1,rect
    wizard_fits('Configurar equipos');axe()
    def shadow(locator):
        return locator.evaluate('(el)=>getComputedStyle(el).boxShadow')
    def assert_raised(locator):
        assert shadow(locator)!='none',locator.inner_text()
    assert_raised(page.get_by_role('button',name='Configurar equipos'))
    assert page.locator('.wizard-decks').evaluate('(e)=>e.scrollHeight<=e.clientHeight+1')
    page.get_by_role('button',name='Cómo se juega').click()
    rules=page.get_by_role('dialog',name='Cómo se juega')
    expect(rules).to_be_visible()
    expect(rules.get_by_role('heading',name='4 · Quesitos')).to_have_count(1)
    axe()
    page.keyboard.press('Escape')
    expect(rules).not_to_be_visible()
    page.locator('.wizard-deck').filter(has_text='Legacy').click()
    assert saved(page)['selectedId']=='legacy'
    page.locator('.wizard-deck').filter(has_text='Hits').click()
    page.get_by_role('button',name='Configurar equipos').click()
    expect(page.locator('#screen-heading')).to_be_focused()
    wizard_fits('Empezar partida');axe()
    assert page.locator('.team-roster').evaluate('(e)=>e.scrollHeight<=e.clientHeight+1')
    names=page.locator('.team-tile .team-setup-title')
    initial=[n.removeprefix('Equipo ') for n in names.all_text_contents()]
    assert len(initial)==2 and len(set(initial))==2 and all(initial)
    for _ in range(8):page.get_by_role('button',name='Añadir equipo').click()
    expanded=names.all_text_contents()
    assert len(expanded)==10 and len(set(expanded))==10
    assert [n.removeprefix('Equipo ') for n in expanded[:2]]==initial
    wizard_fits('Empezar partida')
    expect(page.get_by_role('button',name='Añadir equipo')).to_be_disabled()
    for i in range(10,2,-1):page.get_by_role('button',name=f'Quitar equipo {i}').click()
    def edit(i):
        page.locator('.team-edit').nth(i-1).click()
        d=page.get_by_role('dialog',name='Editar equipo')
        expect(d).to_be_visible()
        return d
    def close(d):
        d.get_by_role('button',name='Listo').click()
        expect(d).not_to_be_visible()
    d=edit(1)
    choices=d.get_by_label('Elegir nombre del equipo 1 de la lista')
    assert choices.locator('option').count()==42
    expect(choices.locator('option').filter(has_text=initial[1])).to_be_disabled()
    close(d)
    long_name='King Gizzard & The Quiz Wizard'
    d=edit(2)
    d.get_by_label('Nombre del equipo 2',exact=True).fill('Equipo Los Mejores')
    close(d)
    d=edit(1)
    if d.get_by_label('Nombre del equipo 1',exact=True).input_value()!=long_name: d.get_by_label('Elegir nombre del equipo 1 de la lista').select_option(long_name)
    d.locator('summary').click()
    expect(d.get_by_role('button',name='Azul real',exact=True)).to_be_disabled()
    colors=d.locator('.color-option .color-sample').evaluate_all('(els)=>els.map(e=>getComputedStyle(e).backgroundColor)')
    assert colors==['rgb(241, 213, 139)','rgb(121, 170, 250)','rgb(255, 122, 131)',
                   'rgb(191, 145, 249)','rgb(87, 214, 160)','rgb(255, 163, 107)',
                   'rgb(243, 152, 217)','rgb(106, 220, 235)','rgb(213, 222, 228)','rgb(182, 218, 112)']
    axe()
    d.get_by_role('button',name='Morado',exact=True).click()
    close(d)
    d=edit(2)
    d.locator('summary').click()
    expect(d.get_by_role('button',name='Morado',exact=True)).to_be_disabled()
    d.get_by_role('button',name='Verde',exact=True).click()
    d.get_by_label('Nombre del equipo 2',exact=True).fill(long_name)
    close(d)
    page.get_by_role('button',name='Empezar partida').click()
    expect(page.get_by_role('alert')).to_have_text('Cada equipo debe tener un nombre distinto.')
    wizard_fits('Empezar partida')
    d=edit(2)
    d.get_by_label('Nombre del equipo 2',exact=True).fill('Equipo Los Mejores')
    close(d)
    page.get_by_role('button',name='← Mazo').click()
    wizard_fits('Configurar equipos')
    page.get_by_role('button',name='Configurar equipos').click()
    page.get_by_role('button',name='Mis mazos').click()
    page.get_by_role('button',name='Volver',exact=True).click()
    assert names.all_text_contents()==['Equipo '+long_name,'Equipo Los Mejores']
    wizard_fits('Empezar partida');axe()
    page.get_by_label('Cartas para ganar').select_option('5')
    page.get_by_role('button',name='Empezar partida').click()
    first=saved(page);m=first['match'];deck=tracks[m['deckId']]
    assert len(first['history'][m['deckId']])==2
    assert [p['color'] for p in m['players']]==['violet','mint']
    assert [p['name'] for p in m['players']]==[long_name,'Los Mejores']
    expect(page.locator('.match-heading h1')).to_have_text('Equipo '+m['players'][m['turn']]['name']+'.')
    expect(page.locator('.player-name').nth(0)).to_contain_text(long_name)
    assert all(not name.startswith('Equipo ') for name in page.locator('.player-name').all_text_contents())
    page.get_by_role('button',name='Hitstamina. 3.0.0, inicio').click()
    wizard_fits('Configurar equipos')
    resume=page.get_by_role('button',name='Continuar partida guardada')
    assert 'primary' in resume.get_attribute('class')
    assert 'secondary' in page.get_by_role('button',name='Configurar equipos').get_attribute('class')
    resume.click()
    assert saved(page)['match']==m
    assert m['phase']=='warmup' and m['turn']==0
    assert [p['tokens'] for p in m['players']]==[1,1]
    normal_id=m['current']
    for index in range(2):
        warm=saved(page)['match']; seed=warm['players'][index]['cards'][0]
        expect(page.get_by_text(f"Hits · CARTA 0 · {index+1}/2",exact=True)).to_be_visible()
        expect(page.get_by_role('link',name='Abrir canción',exact=True)).to_have_attribute('href',deck[seed]['youtubeUrl'])
        expect(page.locator('.warmup-timeline')).to_be_visible()
        expect(page.locator('.opening-card-back')).to_be_visible()
        assert page.locator('.opening-card-back').get_attribute('data-era') is None
        expect(page.locator('.song-card')).to_have_count(0)
        expect(page.locator('.opening-card-back')).to_have_text('CARTA 0?Tu primera carta')
        assert deck[seed]['title'] not in page.locator('.warmup-timeline').inner_text()
        expect(page.locator('.warmup-timeline .slot-button')).to_have_count(0)
        expect(page.locator('.warmup-timeline .opening-card-title')).to_have_count(0)
        if page.viewport_size['height']>=720:
            assert page.locator('.warmup-timeline').bounding_box()['height']>=180
            control=page.locator('.warmup-controls').bounding_box()
            assert page.viewport_size['height']-(control['y']+control['height'])<=25,control
        expect(page.get_by_role('progressbar').nth(index)).to_have_attribute('aria-valuenow','0')
        check_turn_layout(page);axe()
        play=page.get_by_role('link',name='Abrir canción',exact=True)
        qr_button=page.get_by_role('button',name='Código QR')
        assert_raised(play);assert_raised(qr_button)
        assert shadow(play)!=shadow(qr_button)
        assert shadow(page.locator('.music-panel'))=='none'
        assert shadow(page.locator('.warmup-timeline'))=='none'
        if index==0:
            # Synthetic lyrics only. No outgoing requests and no answer in the popup.
            lookup='https://lrclib.net/api/search?*'
            sample=dict(id=12345,trackName=deck[seed]['title'],artistName=deck[seed]['artist'],
                plainLyrics='1997\nBrújulas fulgores vagabundos planetarios faroles valientes\n'
                            'Caminantes nocturnos tejados luminosos luciérnagas viajeras doradas')
            def lyrics(route):
                route.fulfill(json=[sample],headers={'Access-Control-Allow-Origin':'*'})
            page.route(lookup,lyrics)
            page.get_by_role('button',name='Karaoke a ciegas').click()
            singer=page.get_by_role('dialog',name='Karaoke a ciegas')
            expect(singer.locator('.sing-lines strong')).to_have_text('••••')
            singer.get_by_role('button',name='Frase siguiente').click()
            masked=[singer.locator('.sing-lines strong').inner_text()]
            singer.get_by_role('button',name='Frase siguiente').click()
            masked.append(singer.locator('.sing-lines strong').inner_text())
            assert ' '.join(masked).count('••••')==1,masked
            singer.get_by_role('button',name='Cerrar').click()
            page.unroute(lookup,lyrics)
            page.get_by_role('button',name='QR de karaoke').click()
            invite=page.get_by_role('dialog',name='QR de karaoke')
            expect(invite.get_by_role('img')).to_be_visible()
            if qr_path and context.browser:
                page.add_script_tag(path=qr_path)
                decoded=invite.get_by_role('img').evaluate("img=>{const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;const ctx=c.getContext('2d');ctx.drawImage(img,0,0);const im=ctx.getImageData(0,0,c.width,c.height);return jsQR(im.data,c.width,c.height)?.data}")
                assert decoded==url+'#karaoke=9ix'
                guest=context.browser.new_page()
                guest.route('https://**/*',lambda route:route.abort())
                guest.route('https://lrclib.net/api/get/12345',lambda route:
                    route.fulfill(json=sample,headers={'Access-Control-Allow-Origin':'*'}))
                guest.goto(decoded)
                expect(guest.locator('.sing-lines strong')).to_have_text('••••')
                for line in masked:
                    guest.get_by_role('button',name='Frase siguiente').click()
                    expect(guest.locator('.sing-lines strong')).to_have_text(line)
                guest.close()
            invite.get_by_role('button',name='Cerrar').click()
            assert saved(page)['match']['phase']=='warmup'
            page.get_by_role('button',name='Código QR').click()
            qr0=page.get_by_alt_text('Código QR de YouTube Music')
            expect(qr0).to_be_visible()
            if qr_path:
                page.add_script_tag(path=qr_path)
                decoded=qr0.evaluate("img=>{const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;const ctx=c.getContext('2d');ctx.drawImage(img,0,0);const im=ctx.getImageData(0,0,c.width,c.height);return jsQR(im.data,c.width,c.height)?.data}")
                assert decoded==deck[seed]['youtubeUrl']
            page.get_by_role('dialog',name='Código QR').get_by_role('button',name='Cerrar').click()
        page.get_by_role('button',name='Revelar carta 0').click()
        expect(page.get_by_role('heading',name=deck[seed]['title'],exact=True)).to_be_visible()
        expect(page.locator('.warmup-timeline .time-card strong')).to_have_text(str(deck[seed]['year']))
        year=deck[seed]['year']
        era= 'deco' if year<1950 else 'rock' if year<1960 else 'psychedelia' if year<1970 else 'disco' if year<1980 else 'new-wave' if year<1990 else 'grunge' if year<2000 else 'digital' if year<2010 else 'indie' if year<2020 else 'future'
        expect(page.locator('.warmup-timeline .song-card')).to_have_attribute('data-era',era)
        expect(page.locator('.warmup-timeline .time-card small')).to_have_text(deck[seed]['artist'])
        expect(page.locator('.opening-card-back')).to_have_count(0)
        expect(page.get_by_role('progressbar').nth(index)).to_have_attribute('aria-valuenow','0')
        check_turn_layout(page);axe()
        assert shadow(page.get_by_role('button',name='¡Sí! +1 quesito')) == shadow(page.get_by_role('button',name='No, solo la carta'))
        if index==0:
            # Reload at the decision point: the answer and token count persist.
            page.reload()
            expect(page.get_by_role('heading',name=deck[seed]['title'],exact=True)).to_be_visible()
            assert saved(page)['match']['phase']=='warmupReveal'
        page.get_by_role('button',name='¡Sí! +1 quesito' if index==0 else 'No, solo la carta').click()
    m=saved(page)['match']
    assert m['phase']=='place' and m['round']==1 and m['current']==normal_id
    assert [p['tokens'] for p in m['players']]==[2,1]
    assert all(len(p['cards'])==1 for p in m['players'])
    assert normal_id not in saved(page)['history'][m['deckId']]
    def check_turn_color(match):
        swatch,ink={'violet':('rgb(191, 145, 249)','rgb(101, 60, 148)'), 'mint':('rgb(87, 214, 160)','rgb(23, 92, 55)'), 'coral':('rgb(255, 122, 131)','rgb(160, 45, 60)')}[match['players'][match['turn']]['color']]
        for selector in ('.match-heading h1','.timeline-panel .timeline-title h2','.timeline-panel .slot-button'):
            if page.locator(selector).count():
                assert page.locator(selector).first.evaluate('(el)=>getComputedStyle(el).color')==swatch,selector
        assert page.locator('.timeline-panel .time-card').first.evaluate('(el)=>getComputedStyle(el).backgroundColor')==swatch
        assert 'linear-gradient' in page.locator('.timeline-panel .time-card').first.evaluate('(el)=>getComputedStyle(el).backgroundImage')
    check_turn_color(m);check_turn_layout(page)
    slot=page.locator('.slot-button').first
    assert_raised(slot)
    assert slot.evaluate('(el)=>getComputedStyle(el).borderTopStyle')=='solid'
    assert shadow(page.locator('.time-card').first)=='none'
    assert shadow(page.locator('.player-score:not(.active)').first)=='none'
    if 720<=page.viewport_size['height'] and page.viewport_size['width']<=700:
        assert page.locator('.player-score').first.bounding_box()['height']>=110
        toolbar=page.locator('.game-toolbar').bounding_box()
        assert page.viewport_size['height']-(toolbar['y']+toolbar['height'])<=25,toolbar
    page.get_by_role('button',name='Otras líneas').click()
    others=page.get_by_role('dialog',name='Otras líneas temporales')
    expect(others).to_be_visible()
    others.locator('summary').first.click()
    expect(others.locator('.time-card').first).to_be_visible()
    others.get_by_role('button',name='Cerrar').click()
    page.get_by_role('button',name='Opciones',exact=True).click()
    options=page.get_by_role('dialog',name='Opciones de partida')
    expect(options.get_by_role('button',name='Pista no disponible')).to_be_visible()
    options.get_by_role('button',name='Cerrar').click()
    expect(page.get_by_role('link',name='Abrir canción',exact=True)).to_have_attribute('href',deck[m['current']]['youtubeUrl'])
    page.get_by_role('button',name='Código QR').click()
    qr=page.get_by_alt_text('Código QR de YouTube Music')
    expect(qr).to_be_visible()
    if qr_path:
        page.add_script_tag(path=qr_path)
        actual=qr.evaluate("""img=>{const c=document.createElement('canvas');c.width=img.naturalWidth;c.height=img.naturalHeight;const ctx=c.getContext('2d');ctx.drawImage(img,0,0);const im=ctx.getImageData(0,0,c.width,c.height);return jsQR(im.data,c.width,c.height)?.data}""")
        assert actual==deck[m['current']]['youtubeUrl'],actual
    page.get_by_role('dialog',name='Código QR').get_by_role('button',name='Cerrar').click()
    assert m['current'] in saved(page)['history'][m['deckId']]
    check_layout(page);axe()
    # Correct placement including equality; verify winner and score.
    p=m['players'][m['turn']]
    year=deck[m['current']]['year'];seed=deck[p['cards'][0]]['year']
    index=0 if year<=seed else 1
    page.locator('.slot-button').nth(index).click()
    reveal=page.get_by_role('button',name='Revelar carta',exact=True)
    expect(reveal).to_be_visible()
    assert_raised(reveal)
    assert shadow(page.get_by_role('link',name='Abrir canción',exact=True))!=shadow(reveal)
    check_turn_layout(page);axe()
    page.get_by_role('button',name='Reto',exact=True).click()
    challenge=page.get_by_role('dialog',name='Reto · 1 quesito')
    expect(challenge).to_be_visible()
    axe()
    challenge.get_by_role('button',name='Reto · 1 quesito',exact=True).click()
    expect(challenge).not_to_be_visible()
    assert len(saved(page)['match']['challenges'])==1
    expect(page.get_by_role('button',name='Cambiar posición')).to_be_disabled()
    check_turn_layout(page)

    page.get_by_role('button',name='Revelar carta').click()
    expect(page.get_by_role('heading',name=deck[m['current']]['title'],exact=True)).to_be_visible()
    page.get_by_label('Artista y título acertados').check()
    check_turn_layout(page);axe()
    page.get_by_role('button',name='Comprobar colocación').click()
    done=saved(page);assert done['match']['result']['wonBy']==p['id']
    assert len(done['match']['players'][m['turn']]['cards'])==2
    assert done['match']['players'][m['turn']]['tokens']==p['tokens']+1
    check_turn_layout(page)
    page.get_by_role('button',name='Siguiente turno').click()
    next_state=saved(page);assert next_state['match']['turn']==(m['turn']+1)%2
    assert next_state['match']['current']!=m['current']
    check_turn_color(next_state['match']);check_turn_layout(page);axe()
    # Correct a discarded song, restore the team and replay the previous turn.
    def correction(label):
        page.get_by_role('button',name='Opciones',exact=True).click()
        page.get_by_role('button',name='Corregir partida').click()
        page.get_by_role('button',name=label,exact=True).click()
        return page.get_by_role('dialog',name=label,exact=True)
    cards=correction('Corregir cartas')
    expect(cards.locator('select').first.locator('option')).to_have_count(1)
    axe()
    cards.get_by_label('Adjudicar a').select_option(value='')
    cards.get_by_role('button',name='Guardar carta').click()
    assert len(saved(page)['match']['players'][m['turn']]['cards'])==1
    cards=correction('Corregir cartas')
    cards.get_by_label('Adjudicar a').select_option(value=p['id'])
    cards.get_by_role('button',name='Guardar carta').click()
    tokens=correction('Corregir quesitos')
    tokens.get_by_role('button',name='Quitar un quesito').nth(m['turn']).click()
    tokens.get_by_role('button',name='Guardar quesitos').click()
    assert saved(page)['match']['players'][m['turn']]['tokens']==p['tokens']
    correction('Deshacer último turno').get_by_role('button',name='Confirmar y repetir turno').click()
    assert saved(page)['match']['players']==m['players']
    page.locator('.slot-button').nth(index).click()
    page.get_by_role('button',name='Reto',exact=True).click()
    page.get_by_role('button',name='Reto · 1 quesito',exact=True).click()
    page.get_by_role('button',name='Revelar carta').click()
    page.get_by_label('Artista y título acertados').check()
    page.get_by_role('button',name='Comprobar colocación').click()
    page.get_by_role('button',name='Siguiente turno').click()
    assert saved(page)['match']['current']==next_state['match']['current']
    # Cross-tab, no stale write. The browser reloads its persisted state.
    stale=context.new_page();stale.goto(url)
    page.get_by_role('button',name='Código QR').click()
    page.get_by_role('dialog',name='Código QR').get_by_role('button',name='Cerrar').click()
    expect(stale.get_by_text('Otra ventana cambió los datos')).to_be_visible()
    expect(stale.get_by_role('button',name='Código QR')).to_be_disabled()
    stale.once('dialog',lambda d:d.accept())
    stale.get_by_role('button',name='Cargar datos guardados').click()
    expect(stale.get_by_text('Otra ventana cambió los datos')).not_to_be_visible()
    stale.close()
    # Two distinct contracts: the service worker loads the saved game when
    # the origin is unavailable, and the UI reacts to the browser's network
    # status signal. Chromium headless versions differ in whether set_offline
    # changes navigator.onLine on reload, so explicitly model that signal.
    page.wait_for_function('Boolean(navigator.serviceWorker.controller)')
    page.add_init_script("""if (sessionStorage.getItem('qa-offline') === '1') {
        Object.defineProperty(navigator,'onLine',{configurable:true,get:()=>false});
    }""")
    # A query-string variant is intentionally absent from the precache.
    assert page.evaluate("""async()=> {
        const r=await fetch(new URL('index.html?qa-offline-probe=1',location.href),{cache:'no-store'});
        return r.ok;
    }"""), 'The uncached probe must be reachable before the outage'
    offline_snapshot=saved(page)
    page.evaluate("sessionStorage.setItem('qa-offline','1')")
    server.origin_unavailable=True
    context.set_offline(True)
    try:
        response=page.reload()
        assert response and response.from_service_worker, 'Offline navigation must use the service worker'
        assert page.evaluate("""async()=> {
            try {
                const r=await fetch(new URL('index.html?qa-offline-probe=1',location.href),{cache:'no-store'});
                return !r.ok;
            } catch { return true; }
        }"""), 'The uncached origin must be unavailable'
        expect(page.get_by_text('Sin conexión',exact=True)).to_be_visible()
        assert saved(page)==offline_snapshot, 'Offline reload must preserve all persisted data'
        check_turn_color(saved(page)['match'])
    finally:
        server.origin_unavailable=False
        context.set_offline(False)
        page.evaluate("""()=>{
            sessionStorage.removeItem('qa-offline');
            delete navigator.onLine;
            window.dispatchEvent(new Event('online'));
        }""")
    expect(page.get_by_text('Sin conexión',exact=True)).not_to_be_visible()
    # Backup restore and old history protection.
    page.get_by_role('button',name='Mis mazos').click()
    expect(page.get_by_role('heading',name='Mis mazos.')).to_be_visible()
    bounds=page.locator('.timeline-library').evaluate('e=>[e.scrollHeight,e.clientHeight,e.scrollWidth,e.clientWidth]')
    assert bounds[0]<=bounds[1]+1 and bounds[2]<=bounds[3]+1,bounds
    expect(page.locator('.library-jumps')).to_have_count(0)
    expect(page.locator('#backup button').first).not_to_be_visible()
    assert page.evaluate('document.documentElement.scrollHeight <= innerHeight+1')
    check_layout(page);axe()
    # Catalog is paginated, searchable, and retains filters when collapsed.
    page.get_by_role('button',name='Ver canciones').click()
    catalog=page.locator('.catalog-browser')
    expect(catalog.locator('.track')).to_have_count(30)
    first_title=catalog.locator('.track strong').first.inner_text()
    catalog.get_by_role('button',name='Siguiente',exact=True).click()
    assert catalog.locator('.track strong').first.inner_text()!=first_title
    catalog.get_by_label('Estado').select_option('used')
    assert catalog.locator('.track').count()==len(saved(page)['history']['hits'])
    catalog.get_by_role('button',name='Editar enlace').first.click()
    expect(catalog.get_by_label('Enlace a YouTube Music')).to_be_visible()
    catalog.get_by_role('button',name='Cancelar',exact=True).click()
    expect(catalog.get_by_label('Enlace a YouTube Music')).to_have_count(0)
    page.get_by_role('button',name='Ocultar canciones').click()
    page.get_by_role('button',name='Ver canciones').click()
    expect(catalog.get_by_label('Estado')).to_have_value('used')
    catalog.get_by_label('Buscar canción').fill('qa-no-such-song-98765')
    expect(catalog.locator('.track')).to_have_count(0)
    page.locator('.stage-library-deck').filter(has_text='Legacy').click()
    used_count=len(saved(page)['globalHistory'])
    expect(page.locator('.stage-library-deck').filter(has_text='Legacy')).to_contain_text(f'{999-used_count} pendientes')
    page.get_by_role('button',name='Ver canciones').click()
    catalog.get_by_label('Estado').select_option('used')
    expect(catalog.locator('.track')).to_have_count(used_count)
    page.locator('.stage-library-deck').filter(has_text='Hits').click()
    page.get_by_role('button',name='Ver canciones').click()
    expect(catalog.get_by_label('Buscar canción')).to_have_value('')
    expect(catalog.get_by_label('Estado')).to_have_value('all')
    expect(catalog.locator('.track')).to_have_count(30)
    check_layout(page);axe()
    page.get_by_role('button',name='Ocultar canciones').click()
    backup=page.locator('#backup')
    backup.locator('summary').click()
    with page.expect_download() as downloaded:backup.get_by_role('button',name='Descargar copia').click()
    assert downloaded.value.suggested_filename=='hitstamina-3-copia.json'
    payload=json.loads(downloaded.value.path().read_text())
    assert payload['state']['match']['current']==next_state['match']['current']
    local_reset=page.get_by_role('button',name='Reiniciar este mazo',exact=True)
    page.once('dialog',lambda d:d.dismiss())
    local_reset.click()
    assert saved(page)==payload['state']
    page.once('dialog',lambda d:d.accept())
    local_reset.click()
    expect(local_reset).to_be_disabled()
    expect(page.locator('.stage-library-deck').filter(has_text='Hits')).to_contain_text('300 pendientes')
    expect(page.locator('.stage-library-deck').filter(has_text='Legacy')).to_contain_text(f'{999-used_count} pendientes')
    assert saved(page)['globalHistory']==payload['state']['globalHistory']
    assert saved(page)['match'] is None
    page.once('dialog',lambda d:d.accept())
    page.locator('#compartir summary').click()
    page.get_by_role('button',name='Reiniciar historial global',exact=True).click()
    assert saved(page)['match'] is None
    assert saved(page)['globalHistory']==[] and saved(page)['history']=={}
    expect(page.locator('.stage-library-deck').filter(has_text='Legacy')).to_contain_text('999 pendientes')
    expect(page.locator('.stage-library-deck').filter(has_text='Hits')).to_contain_text('300 pendientes')
    backup.locator('input[type=file]').set_input_files({'name':'test.json','mimeType':'application/json','buffer':json.dumps(payload).encode()})
    page.once('dialog',lambda d:d.accept())
    backup.get_by_role('button',name='Restaurar copia',exact=True).click()
    assert saved(page)['match']['current']==next_state['match']['current']
    assert saved(page)['globalHistory']==payload['state']['globalHistory']
    page.get_by_role('button',name='Juego',exact=True).click()
    page.get_by_role('button',name='Opciones',exact=True).click()
    page.get_by_role('dialog',name='Opciones de partida').get_by_role('button',name='Finalizar partida',exact=True).click()
    modal=page.get_by_role('dialog',name='¿Dar por terminada la partida?')
    expect(modal).to_be_visible()
    page.keyboard.press('Escape')
    expect(modal).not_to_be_visible()
    page.get_by_role('button',name='Opciones',exact=True).click()
    page.get_by_role('dialog',name='Opciones de partida').get_by_role('button',name='Finalizar partida',exact=True).click()
    modal.get_by_role('button',name='Finalizar partida').click()
    expect(page.get_by_role('heading',name='Partida finalizada')).to_be_visible()
    page.get_by_role('button',name='Añadir integrantes',exact=True).click()
    members=page.get_by_role('dialog',name='Integrantes de la partida')
    field=members.get_by_label('Integrantes (opcional)',exact=True).first
    field.fill('Ana, Laura')
    field.press('Enter')
    members.get_by_role('button',name='Guardar integrantes').click()
    assert saved(page)['archive'][0]['players'][0]['members']==['Ana','Laura']
    page.get_by_role('button',name='Compartir solo canciones',exact=True).click()
    share=page.get_by_role('dialog',name='Compartir solo canciones')
    qr=share.get_by_role('img')
    expect(qr).to_be_visible()
    check_layout(page);axe()
    if qr_path and context.browser:
        page.add_script_tag(path=qr_path)
        link=qr.evaluate("""async img=>{
            await img.decode();
            const c=document.createElement('canvas');
            c.width=c.height=img.naturalWidth;
            const ctx=c.getContext('2d');
            ctx.drawImage(img,0,0);
            const im=ctx.getImageData(0,0,c.width,c.height);
            return jsQR(im.data,c.width,c.height)?.data;
        }""")
        assert link and link.startswith(url+'#escuchadas=')
        assert link==share.get_by_role('link',name='Enviar por WhatsApp').evaluate(
            "a=>new URL(a.href).searchParams.get('text').split('\\n').pop()")
        guest=context.browser.new_context(viewport=page.viewport_size)
        other=guest.new_page()
        other.goto(link)
        accept=other.get_by_role('button',name='Incorporar al historial')
        expect(accept).to_be_visible()
        assert other.evaluate("localStorage.getItem('hitsterbrainz.v3')") is None
        other.get_by_role('button',name='Cancelar').click()
        other.wait_for_function('!location.hash')
        assert other.evaluate("localStorage.getItem('hitsterbrainz.v3')") is None
        other.get_by_role('button',name='Mis mazos',exact=True).click()
        other.locator('#compartir summary').click()
        other.get_by_label('Enlace de otra partida').fill(link)
        other.get_by_role('button',name='Revisar enlace').click()
        accept.click()
        expect(other.get_by_role('status').filter(has_text='Añadidas')).to_be_visible()
        imported=saved(other)
        assert len(imported['globalHistory'])==len(saved(page)['match']['sharedIds'])
        assert imported['match'] is None and not imported['archive']
        other.reload()
        expect(other.get_by_text('Ya tienes todas estas canciones en tu historial.')).to_be_visible()
        assert saved(other)==imported
        guest.close()
    share.get_by_role('button',name='Cerrar').click()
    page.get_by_role('button',name='Compartir partida completa').click()
    transfer=page.get_by_role('dialog',name='Compartir partidas')
    expect(transfer.get_by_role('img')).to_be_visible()
    check_layout(page);axe()
    if context.browser:
        full=transfer.get_by_role('link').evaluate(
            "a=>new URL(a.href).searchParams.get('text').split('\\n').pop()")
        assert full.startswith(url+'#partidas=')
        guest=context.browser.new_context(viewport=page.viewport_size)
        other=guest.new_page()
        other.goto(full)
        accept=other.get_by_role('button',name='Confirmar importación')
        expect(accept).to_be_visible()
        assert other.evaluate("localStorage.getItem('hitsterbrainz.v3')") is None
        accept.click()
        other.get_by_role('button',name='Ver histórico').click()
        assert not other.evaluate('location.hash')
        assert saved(other)['archive']==saved(page)['archive']
        other.goto(full)
        expect(other.get_by_text('No hay cambios que guardar.')).to_be_visible()
        guest.close()
    transfer.get_by_role('button',name='Cerrar').click()
    page.get_by_role('button',name='Nueva partida').click()
    page.get_by_role('button',name='Histórico',exact=True).click()
    expect(page.get_by_text('Ana · Laura',exact=True)).to_be_visible()
    check_layout(page);axe()
    page.get_by_role('button',name='Ranking',exact=True).click()
    expect(page.get_by_role('heading',name='Ranking individual')).to_be_visible()
    page.get_by_role('button',name='← Volver',exact=True).click()
    wizard_fits('Configurar equipos')
    page.get_by_role('button',name='Configurar equipos').click()
    assert names.count()==2 and len(set(names.all_text_contents()))==2
    page.get_by_role('button',name='Cooperativo').click()
    d=edit(1)
    d.get_by_label('Nombre del equipo 1',exact=True).fill('Camela Sound System')
    d.locator('.color-picker summary').click()
    d.get_by_role('button',name='Rojo',exact=True).click()
    close(d)
    wizard_fits('Empezar partida')
    page.get_by_label('Cartas para ganar').select_option('5')
    consumed=set(saved(page)['history']['hits'])
    page.get_by_role('button',name='Empezar partida').click()
    new=saved(page)['match']
    assert new['coop'] and len(new['players'])==1 and new['players'][0]['tokens']==5
    assert new['players'][0]['name']=='Camela Sound System'
    expect(page.locator('.match-heading h1')).to_have_text('Equipo Camela Sound System.')
    check_layout(page);axe()
    assert {new['current'],*new['pile'],*new['players'][0]['cards']}.isdisjoint(consumed)
    # Provider-neutral AI prompt: file validation, auto-name, deduplication
    # and partial import without changing the saved match.
    page.get_by_role('button',name='Mis mazos').click()
    page.get_by_role('button',name='Crear mazo con IA').click()
    builder=page.get_by_role('dialog',name='Crear mazo con IA')
    expect(builder).to_be_visible()
    builder.get_by_text('Ver prompt completo',exact=True).click()
    expect(builder.get_by_label('Prompt para crear mazos')).to_be_visible()
    assert 'MusicBrainz' in builder.get_by_label('Prompt para crear mazos').input_value()
    with page.expect_download() as downloaded:
        builder.get_by_role('button',name='Descargar prompt').click()
    assert downloaded.value.suggested_filename=='hitstamina-prompt.txt'
    assert 'Hitstamina' in downloaded.value.path().read_text()
    assert '"tracks"' in downloaded.value.path().read_text()
    builder.get_by_text('Ver prompt completo',exact=True).click()
    axe()
    builder.locator('input[type=file]').set_input_files({'name':'invalido.json','mimeType':'application/json','buffer':b'{bad}'})
    expect(builder.get_by_role('alert')).to_have_text('JSON inválido')
    payload={'name':'Mazo IA de prueba','tracks':[{'title':'Pista '+str(i),'artist':'Grupo '+str(i),'year':1990+i,'mbid':None,'youtubeUrl':'https://music.youtube.com/watch?v=abcdefghijk' if i<6 else None} for i in range(11)]}
    empty={'tracks':payload['tracks'][6:]}
    builder.locator('input[type=file]').set_input_files({'name':'sin-enlaces.json','mimeType':'application/json','buffer':json.dumps(empty).encode()})
    expect(builder.get_by_text('Ninguna de las 5',exact=False)).to_be_visible()
    expect(builder.get_by_role('button',name='Importar',exact=False)).to_have_count(0)
    builder.get_by_role('button',name='Corregir con IA').click()
    builder.get_by_text('Ver prompt completo',exact=True).click()
    correction=builder.get_by_label('Instrucciones de corrección').input_value()
    assert 'Sin spoilers' in correction and 'Pista 6' not in correction
    payload['tracks'].append(payload['tracks'][0].copy())
    builder.locator('input[type=file]').set_input_files({'name':'resultado.json','mimeType':'application/json','buffer':json.dumps(payload).encode()})
    expect(builder.get_by_label('Nombre del mazo')).to_have_value('Mazo IA de prueba')
    expect(builder.get_by_text('1 fila omitida',exact=True)).to_be_visible()
    assert builder.locator('.import-stat-grid strong').all_text_contents()==['12','6','6']
    axe()
    builder.get_by_role('button',name='Importar 6 canciones').click()
    expect(builder).not_to_be_visible()
    expect(page.locator('.deck.selected')).to_contain_text('Mazo IA de prueba')
    after=saved(page)
    assert after['match']==new
    # Custom-deck operations go through the same persistence boundary as gameplay.
    custom_id=after['selectedId']
    def own_deck():
        return next(d for d in saved(page)['decks'] if d['id']==custom_id)
    page.get_by_text('Editar mazo',exact=True).click()
    page.get_by_label('Renombrar mazo').fill('Mazo IA de prueba renombrado')
    page.get_by_role('button',name='Guardar nombre').click()
    assert own_deck()['name']=='Mazo IA de prueba renombrado'
    manual=page.locator('#manual-v3')
    manual.locator('summary').click()
    manual.get_by_label('Título').fill('Pista nueva')
    manual.get_by_label('Artista').fill('Grupo nuevo')
    manual.get_by_label('Año').fill('2004')
    manual.get_by_label('Enlace a YouTube Music').fill('https://music.youtube.com/watch?v=abcdefghijk')
    manual.get_by_role('button',name='Añadir canción').click()
    assert len(own_deck()['tracks'])==7
    page.get_by_role('button',name='Ver canciones').click()
    row=page.locator('.catalog-browser .track').filter(has_text='Pista nueva')
    row.get_by_role('button',name='Editar canción').click()
    manual.get_by_label('Título').fill('Pista corregida')
    manual.get_by_role('button',name='Guardar edición').click()
    row=page.locator('.catalog-browser .track').filter(has_text='Pista corregida')
    expect(row).to_have_count(1)
    page.once('dialog',lambda dialog:dialog.dismiss())
    row.get_by_role('button',name='Quitar').click()
    assert len(own_deck()['tracks'])==7
    page.once('dialog',lambda dialog:dialog.accept())
    row.get_by_role('button',name='Quitar').click()
    assert len(own_deck()['tracks'])==6
    assert saved(page)['match']==new
    page.get_by_role('button',name='Juego',exact=True).click()
    expect(page.locator('.match-heading h1')).to_have_text('Equipo Camela Sound System.')
    page.reload()
    page.get_by_role('button',name='Hitstamina. 3.0.0, inicio').click()
    expect(page.locator('.wizard-decks')).to_contain_text('Mazo IA de prueba')
    assert not errors,errors
    page.close()

def run_mobile_fit(context,url):
    page=context.new_page()
    context.route("https://**/*",lambda route: route.abort())
    page.goto(url)
    page.locator('.wizard-decks .deck').filter(has_text='Legacy').click()
    page.get_by_role('button',name='Configurar equipos').click()
    for i,name,color in [(0,'Las Nancys Rubias','Fucsia'),(1,'Cuatro Estacionados','Naranja')]:
        page.locator('.team-edit').nth(i).click()
        d=page.get_by_role('dialog',name='Editar equipo')
        d.get_by_label(f'Nombre del equipo {i+1}',exact=True).fill(name)
        d.locator('summary').click()
        d.get_by_role('button',name=color,exact=True).click()
        d.get_by_role('button',name='Listo').click()
    page.get_by_role('button',name='Empezar partida').click()
    page.get_by_role('button',name='Revelar carta 0').click()
    page.get_by_role('button',name='No, solo la carta').click()
    expect(page.locator('.match-heading h1')).to_have_text('Equipo Cuatro Estacionados.')
    # When the full name fits on a line but "Equipo + name" does not,
    # move the entire name to the second line rather than splitting it.
    def check_heading_wrap():
        info=page.locator('.match-heading h1').evaluate("""h=>{
          const prefix=h.querySelector('.turn-team-prefix');
          const name=h.querySelector('.turn-team-name');
          const range=document.createRange();range.selectNodeContents(name);
          const rects=[...range.getClientRects()].filter(r=>r.width>0);
          const lines=[...new Set(rects.map(r=>Math.round(r.top)))];
          return {prefixTop:prefix.getBoundingClientRect().top,nameTop:name.getBoundingClientRect().top,lines,headingWidth:h.clientWidth,nameWidth:name.getBoundingClientRect().width}
        }""")
        assert info['nameTop']>info['prefixTop']+5,info
        assert len(info['lines'])==1,info
    check_heading_wrap()
    def variants():
        old=saved(page)['match']
        for w,h in [(412,846),(412,760),(393,740),(360,640),(320,640)]:
            page.set_viewport_size({'width':w,'height':h})
            page.wait_for_function("Math.abs(document.querySelector('.in-game').getBoundingClientRect().height-Math.min(innerHeight,visualViewport.height))<=1")
            check_turn_layout(page)
            assert saved(page)['match']==old
        page.set_viewport_size({'width':412,'height':846})
        page.wait_for_function("Math.abs(document.querySelector('.in-game').getBoundingClientRect().height-Math.min(innerHeight,visualViewport.height))<=1")
        # Android can enlarge text independently of CSS viewport dimensions.
        page.evaluate("document.documentElement.style.webkitTextSizeAdjust='120%'")
        check_turn_layout(page)
        page.evaluate("document.documentElement.style.webkitTextSizeAdjust=''")
        assert saved(page)['match']==old
    variants()
    page.get_by_role('button',name='Revelar carta 0').click()
    variants()
    page.get_by_role('button',name='No, solo la carta').click()
    variants()
    page.locator('.slot-button').first.click()
    variants()
    page.get_by_role('button',name='Revelar carta',exact=True).click()
    variants()
    page.get_by_role('button',name='Comprobar colocación').click()
    variants()
    page.get_by_role('button',name='Siguiente turno').click()
    variants()
    if page.locator('.match-heading h1').inner_text().replace('\n',' ') == 'Equipo Cuatro Estacionados.':
        check_heading_wrap()
    page.close()


def run_stage_identity(context, url, axe_path=None):
    """Check all four stage identities, including resume after selecting another deck."""
    page=context.new_page()
    context.route("https://**/*",lambda route: route.abort())
    page.goto(url)
    root=page.locator('.timeline-app')
    expect(root).to_have_attribute('data-stage','festival')
    stage_specs=[
        ('Legacy','legacy','#7ce4d3'),
        ('Hits','hits','#efaaff'),
        ('Generación 66','generation','#ffc398'),
        ('Gizzverse','gizzard','#c2f577'),
    ]
    def assert_stage(stage,accent):
        expect(root).to_have_attribute('data-stage',stage)
        assert root.evaluate("el=>getComputedStyle(el).getPropertyValue('--accent').trim()")==accent
        assert root.locator('.topbar').evaluate("el=>getComputedStyle(el,'::after').backgroundColor")=='rgb('+', '.join(str(int(accent[i:i+2],16)) for i in [1,3,5])+')'
    prints=set()
    for index,(name,stage,accent) in enumerate(stage_specs):
        tile=page.locator('.wizard-deck').filter(has_text=name)
        expect(tile).to_have_attribute('data-deck-stage',stage)
        tile.click()
        page.get_by_role('button',name='Configurar equipos').click()
        assert_stage(stage,accent)
        check_layout(page)
        if index:page.once('dialog',lambda dialog:dialog.accept())
        page.get_by_role('button',name='Empezar partida').click()
        assert_stage(stage,accent)
        check_turn_layout(page)
        expect(page.locator('.opening-card-back')).to_be_visible()
        assert page.locator('.opening-card-back').get_attribute('data-era') is None
        pattern=page.locator('.opening-card-back').evaluate("el=>getComputedStyle(el,'::before').backgroundImage")
        assert pattern not in prints and pattern != 'none',pattern
        prints.add(pattern)
        if axe_path:
            page.add_script_tag(path=axe_path)
            issues=page.evaluate("""async()=>{const r=await axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa','best-practice']}});return r.violations.map(v=>({id:v.id,nodes:v.nodes.map(n=>({target:n.target,reason:n.failureSummary}))}))}""")
            assert not issues,(name,issues)
        # Library selection is contextual, not a change to the running game.
        other_name,other_stage,other_accent=stage_specs[(index+1)%len(stage_specs)]
        page.get_by_role('button',name='Mis mazos').click()
        page.locator('.stage-library-deck').filter(has_text=other_name).click()
        assert_stage(other_stage,other_accent)
        page.get_by_role('button',name='Juego',exact=True).click()
        assert_stage(stage,accent)
        page.get_by_role('button',name='Hitstamina. 3.0.0, inicio').click()
        expect(root).to_have_attribute('data-stage','festival')
        page.get_by_role('button',name='Continuar partida guardada').click()
        assert_stage(stage,accent)
        page.reload()
        assert_stage(stage,accent)
        page.get_by_role('button',name='Hitstamina. 3.0.0, inicio').click()
    page.close()

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--browser-executable')
    parser.add_argument('--browser-arg',action='append',default=[])
    parser.add_argument('--axe-path')
    parser.add_argument('--qr-path')
    args=parser.parse_args()
    dist=ROOT/'dist'
    if not (dist/'sw.js').is_file():parser.error('Build the app first: npm run build')
    tracks=json.loads(subprocess.check_output(['node','--input-type=module','-e',"import {freshV3} from './src/v3state.js';console.log(JSON.stringify(Object.fromEntries(freshV3().decks.map(d=>[d.id,Object.fromEntries(d.tracks.map(t=>[t.id,t]))]))))"],cwd=ROOT,text=True))
    with tempfile.TemporaryDirectory() as tmp:
        shutil.copytree(dist,Path(tmp)/'hitstamina')
        server=ThreadingHTTPServer(('127.0.0.1',0),partial(QuietHandler,directory=tmp))
        server.origin_unavailable=False
        threading.Thread(target=server.serve_forever,daemon=True).start()
        url=f'http://127.0.0.1:{server.server_port}/hitstamina/'
        try:
            with sync_playwright() as pw:
                for width,height in [(320,640),(390,844),(412,846),(1280,900)]:
                    browser=pw.chromium.launch(headless=True,executable_path=args.browser_executable,args=args.browser_arg)
                    try:
                        context=browser.new_context(viewport={'width':width,'height':height})
                        run_game(context,url,tracks,server,args.axe_path,args.qr_path)
                        print(f'{width}×{height}: PASS — QR, línea temporal, quesitos, turnos, historial, copia y offline')
                    finally:browser.close()
                browser=pw.chromium.launch(headless=True,executable_path=args.browser_executable,args=args.browser_arg)
                try:
                    context=browser.new_context(viewport={'width':412,'height':846},is_mobile=True,has_touch=True,device_scale_factor=2.25)
                    run_mobile_fit(context,url)
                    print('Android portrait: PASS — 5 viewport sizes, exact reported names, font scaling and all turn phases')
                finally:browser.close()
                browser=pw.chromium.launch(headless=True,executable_path=args.browser_executable,args=args.browser_arg)
                try:
                    context=browser.new_context(viewport={'width':412,'height':846},is_mobile=True,has_touch=True,device_scale_factor=2.25)
                    run_stage_identity(context,url,args.axe_path)
                    print('Stage identity: PASS — Legacy, Hits, Generación 66, Gizzverse, library and resume')
                finally:browser.close()
        finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
