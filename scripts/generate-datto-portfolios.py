"""Generate the DATTO RMM study portfolios. Requires reportlab, like existing PDF scripts."""
from pathlib import Path
import json
from xml.sax.saxutils import escape
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.utils import ImageReader

ROOT=Path(__file__).resolve().parents[1]
CONTENT=json.loads((ROOT/'content/datto-course.json').read_text(encoding='utf-8'))
OUT=ROOT/'public/materials';OUT.mkdir(parents=True,exist_ok=True)
font='Helvetica';bold='Helvetica-Bold'
for regular,strong in [(Path('C:/Windows/Fonts/arial.ttf'),Path('C:/Windows/Fonts/arialbd.ttf')),(Path('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf'),Path('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'))]:
    if regular.exists() and strong.exists():
        pdfmetrics.registerFont(TTFont('DattoText',str(regular)));pdfmetrics.registerFont(TTFont('DattoBold',str(strong)))
        pdfmetrics.registerFontFamily('DattoText',normal='DattoText',bold='DattoBold',italic='DattoText',boldItalic='DattoBold')
        font='DattoText';bold='DattoBold';break
# Current portal identity: charcoal and gold, with light paper for printing.
NAVY=colors.HexColor('#20282C');TEAL=colors.HexColor('#84651F');PALE=colors.HexColor('#F5F6F4');GRAY=colors.HexColor('#58666B')
GOLD=colors.HexColor('#C9A84C');BLACK=colors.HexColor('#101113');LINE=colors.HexColor('#DCE1DF')
ACADEMY_LOGO=ImageReader(str(ROOT/'public/assets/bbs-academy-logo-dark.png'))
BBS_LOGO=ImageReader(str(ROOT/'public/assets/bbs-one-wordmark.png'))
styles=getSampleStyleSheet()
styles.add(ParagraphStyle(name='BodyG',fontName=font,fontSize=10.3,leading=15,textColor=NAVY,spaceAfter=9))
styles.add(ParagraphStyle(name='SmallG',parent=styles['BodyG'],fontSize=8.7,leading=12,spaceAfter=6))
styles.add(ParagraphStyle(name='H1G',fontName=bold,fontSize=23,leading=28,textColor=NAVY,spaceAfter=15))
styles.add(ParagraphStyle(name='H2G',fontName=bold,fontSize=12,leading=16,textColor=TEAL,spaceBefore=9,spaceAfter=7))
styles.add(ParagraphStyle(name='TableG',parent=styles['SmallG'],spaceAfter=0))
styles.add(ParagraphStyle(name='HeaderG',parent=styles['TableG'],fontName=bold,textColor=colors.white))
GLOSSARY=[[('RMM', 'Monitoramento e gestão remota de dispositivos.'), ('Site', 'Agrupamento operacional no contexto do RMM.'), ('Escopo', 'Limite dos recursos e ações autorizados.'), ('Permissão', 'Direito de executar uma ação ou consultar um recurso.')], [('Agente', 'Componente que participa da comunicação do dispositivo com o RMM.'), ('Inventário', 'Informações coletadas sobre o equipamento, com data e contexto.'), ('Managed', 'Tipo de agente voltado à gestão contínua, conforme requisitos.'), ('OnDemand', 'Tipo voltado ao suporte solicitado, com limitações próprias.')], [('Web Remote', 'Recurso de atendimento remoto sujeito a requisitos e autorização.'), ('Privacy Mode', 'Configuração de privacidade que influencia a solicitação de consentimento.'), ('Sessão', 'Período de conexão utilizado no atendimento.'), ('Diagnóstico', 'Investigação que relaciona evidências e hipóteses.')], [('Métrica', 'Medida observada para avaliar o comportamento de um recurso.'), ('Alerta', 'Sinalização de uma condição de monitoramento.'), ('Triagem', 'Avaliação inicial para definir prioridade, responsável e próximo passo.'), ('Impacto', 'Consequência da situação para o usuário e o serviço.')], [('Política', 'Conjunto de configurações ou rotinas aplicado a alvos definidos.'), ('Alvo', 'Dispositivo selecionado para receber uma política ou ação.'), ('Piloto', 'Teste autorizado em escopo reduzido antes de ampliar uma mudança.'), ('Janela', 'Período combinado para executar e validar uma manutenção.')], [('Patch', 'Atualização que precisa ser avaliada conforme o ambiente.'), ('Auditoria', 'Coleta de dados que ajuda a conhecer o estado do dispositivo.'), ('Exceção', 'Desvio justificado, aprovado e sujeito a revisão.'), ('Retorno', 'Procedimento planejado para tratar uma mudança sem o resultado esperado.')], [('Componente', 'Unidade de automação que pode incluir script ou programa.'), ('Job', 'Execução de componentes com alvos e condições definidos.'), ('Quick job', 'Modalidade imediata com comportamento próprio de execução e pendência.'), ('Contexto de execução', 'Identidade e condições sob as quais a ação é executada.')], [('Indicador', 'Informação interpretada com escopo, período e limitações.'), ('Destinatário', 'Pessoa autorizada a receber uma informação.'), ('Evidência', 'Registro que sustenta uma observação ou conclusão.'), ('Acompanhamento', 'Responsabilidade de verificar estabilidade e tratar pendências.')]]

def generate(module):
    story=[];number=module['number']
    def para(text,small=False):story.append(Paragraph(escape(text).replace('\n','<br/>'),styles['SmallG' if small else 'BodyG']))
    def h(text):story.append(Paragraph(escape(text),styles['H2G']))
    def page(title):
        if story:story.append(PageBreak())
        story.append(Paragraph(escape(title),styles['H1G']))
    def table(headers,rows,widths):
        data=[[Paragraph(escape(str(x)),styles['HeaderG' if i==0 else 'TableG']) for x in row] for i,row in enumerate([headers]+rows)]
        t=Table(data,colWidths=widths,repeatRows=1,hAlign='LEFT')
        t.setStyle(TableStyle([('VALIGN',(0,0),(-1,-1),'TOP'),('BACKGROUND',(0,0),(-1,0),NAVY),('ROWBACKGROUNDS',(0,1),(-1,-1),[PALE,colors.white]),('LEFTPADDING',(0,0),(-1,-1),9),('RIGHTPADDING',(0,0),(-1,-1),9),('TOPPADDING',(0,0),(-1,-1),9),('BOTTOMPADDING',(0,0),(-1,-1),9)]));story.append(t);story.append(Spacer(1,9))
    page(f"Módulo {number:02} | {module['title']}")
    para(CONTENT['title'])
    para('Portfólio de estudo e prática • BBS Academy • revisão: 17/12/2026')
    table(['Aula','Público e objetivo'],[(f"{l['number']:02} - {l['title']}",l['audience']+'. '+l['objective']) for l in module['lessons']],[190,297])
    h('Como estudar este módulo')
    para('Reserve cerca de 1 hora, incluindo leitura, exercícios e avaliação. Leia os conceitos; ensaie o fluxo com dados fictícios; compare sua decisão com a orientação; responda às cinco questões de cada aula na plataforma. A carga é uma estimativa curricular de estudo e prática, não de vídeo.')
    h('Vídeos em pausa')
    para(CONTENT['videoNote'])
    h('Seu ambiente de prática')
    para('Use um laboratório autorizado ou responda aos exercícios no papel. Nunca crie, altere ou exclua dados de clientes durante o estudo. Não use senhas, tokens ou dados pessoais reais. Permissões administrativas continuam sob responsabilidade da organização.')
    h('Compatibilidade')
    para(CONTENT['versionNote'])
    for lesson in module['lessons']:
        page(f"Aula {lesson['number']:02} | {lesson['title']}")
        para('Público: '+lesson['audience'],True)
        para('Objetivo: '+lesson['objective'])
        for title,text in lesson['concepts']:h(title);para(text)
        h('Sequência para praticar')
        for i,step in enumerate(lesson['steps'],1):para(str(i)+'. '+step)
        page(f"Prática da aula {lesson['number']:02}")
        h('Cenário de trabalho');para(lesson['scenario'])
        h('Decida antes de consultar');para(lesson['decision']['prompt'])
        table(['Meu próximo passo','Por que essa escolha?'],[('Anote sua decisão antes de ler a orientação.','Registre a informação que ainda precisa conferir.')],[243,244])
        h('Orientação para comparar');para(lesson['decision']['orientation'])
        h('Atividade e entrega esperada');para(lesson['lab'])
        h('Critérios de revisão')
        for check in lesson['checks']:para('• '+check)
        h('Reflita sobre um erro comum')
        para('O que poderia dar errado se você pulasse a conferência de contexto, permissão ou resultado? Escreva uma consequência para o usuário e outra para a equipe. Depois descreva como evitar esse erro.')
        h('Registro do exercício')
        table(['Campo','O que registrar'],[('Contexto','Versão, perfil e entidade fictícia usados no ensaio.'),('Ação','Passos seguidos ou resposta ao caso, sem segredos.'),('Resultado','O que confirmou; o que precisa de revisão; quem pode orientar.')],[90,397])
    page('Revisão e referências do módulo')
    h('Vocabulário para consultar')
    table(['Termo','Significado no curso'],GLOSSARY[number-1],[104,383])
    h('Antes de concluir')
    for lesson in module['lessons']:
        para(f"Aula {lesson['number']:02}: "+' '.join(lesson['checks']))
    para('Na plataforma, responda às duas avaliações deste módulo. A nota mínima é 75%; em cinco questões de mesmo peso, isso exige quatro acertos (80%). A conclusão das duas aulas permite o certificado do módulo. O curso completo também exige a avaliação de fechamento.')
    h('Fontes oficiais para aprofundar')
    refs=list(dict.fromkeys(r for l in module['lessons'] for r in l['references']))
    for i,url in enumerate(refs,1):story.append(Paragraph(f'<link href="{url}" color="#84651F">{i}. {escape(url)}</link>',styles['SmallG']))
    para('Consulta editorial: 17/12/2026. Texto e exercícios originais da academia, apoiados na documentação oficial. Este treinamento não é uma certificação oficial DATTO RMM e não concede acesso administrativo.',True)
    def chrome(c,doc):
        w,height=doc.pagesize;c.saveState()
        # Logos sit in a compact dark masthead, without reducing the study area.
        c.setFillColor(BLACK);c.rect(0,height-47,w,47,fill=1,stroke=0)
        for logo,x,width in [(ACADEMY_LOGO,54,112),(BBS_LOGO,w-144,90)]:
            iw,ih=logo.getSize();lh=width*ih/iw
            c.drawImage(logo,x,height-24-lh/2,width=width,height=lh,mask='auto')
        c.setFont(bold,8);c.setFillColor(colors.white)
        c.drawCentredString(w/2,height-22,'DATTO RMM NA PRÁTICA')
        c.setFont(font,7);c.setFillColor(GOLD)
        c.drawCentredString(w/2,height-35,f'INTERMEDIÁRIO  |  MÓDULO {number:02}')
        c.setStrokeColor(GOLD);c.setLineWidth(2);c.line(0,height-48,w,height-48)
        c.setStrokeColor(LINE);c.setLineWidth(.5);c.line(54,43,w-54,43)
        c.setFillColor(GOLD);c.rect(54,42,36,2,fill=1,stroke=0)
        c.setFont(font,8);c.setFillColor(GRAY);c.drawString(54,29,'Material de estudo • exemplos fictícios • vídeos em pausa');c.drawRightString(w-54,29,str(doc.page));c.restoreState()
    path=OUT/f'portfolio-datto-{number:02}-2026.pdf'
    doc=SimpleDocTemplate(str(path),pagesize=(595.28,841.89),leftMargin=54,rightMargin=54,topMargin=65,bottomMargin=60,title=f"DATTO RMM na Prática - Módulo {number:02} - {module['title']}",author='BBS Academy',subject='Portfólio de estudo para clientes e funcionários')
    doc.build(story,onFirstPage=chrome,onLaterPages=chrome)
    print(path.name)

if __name__=='__main__':
    for module in CONTENT['modules']:generate(module)
