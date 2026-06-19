/**
 * RigFlow — i18n (Internationalization)
 * Idiomas soportados / Supported languages: es, en
 */

const RIGFLOW_I18N = {
  es: {
    // ── NAV / TOPBAR ──────────────────────────────────────────────────
    'nav.home':              '← Inicio',
    'nav.how':               'Cómo funciona',
    'nav.tutorials':         'Tutoriales',
    'nav.support':           'Apoyar',
    'nav.open_app':          'Abrir la app →',
    'nav.go_home':           'Volver al inicio',
    'nav.studio':            'Estudio',
    'nav.panel':             'Panel',
    'nav.scene_editor':      'Editor de escenas',
    'nav.char_editor':       'Editor de personajes',
    'nav.resources':         'Recursos',
    'nav.assets':            'Assets',
    'nav.soon':              'Pronto',

    // ── LANDING ───────────────────────────────────────────────────────
    'landing.eyebrow':       'Software libre · 1,284 animadores activos',
    'landing.h1':            'Animá<br>personajes<br><span>2D.</span>',
    'landing.body':          'Importá tus sprites, componé la escena en un canvas visual y exportá tu animación lista para usar. De cero a producción en minutos. Sin código.',
    'landing.badge':         '100% gratis · sin registro · sin límites',
    'landing.cta_open':      'Abrir RigFlow →',
    'landing.cta_tutorials': 'Ver tutoriales',
    'landing.note':          'Corre en tu navegador · tus archivos nunca salen de tu máquina',
    'landing.film_label':    'Scene Editor · escena_01.mf',
    'landing.film_layers':   'Capas',
    'landing.film_props':    'Props',

    'landing.how_label':     'Cómo funciona · 3 pasos',
    'landing.step1_num':     '— 01',
    'landing.step1_title':   'Importá tus sprites',
    'landing.step1_desc':    'Subí tus imágenes y armá el rig de tu personaje en minutos con el editor visual.',
    'landing.step2_num':     '— 02',
    'landing.step2_title':   'Componé la escena',
    'landing.step2_desc':    'Posicioná, animá y controlá cada elemento directamente en el canvas. Sin código.',
    'landing.step3_num':     '— 03',
    'landing.step3_title':   'Exportá y usá',
    'landing.step3_desc':    'Descargá en GIF, spritesheet o JSON listo para Unity, Godot o Phaser. Inmediatamente.',

    'landing.voices_label':  'Lo que dicen',
    'landing.voice1':        '"Finalmente una herramienta que no me pide un título universitario para animar un personaje."',
    'landing.voice1_from':   'Buenos Aires',
    'landing.voice1_role':   'Diseñadora',
    'landing.voice2':        '"Exporté mi primer spritesheet en 20 minutos. Antes me llevaba horas con otras herramientas."',
    'landing.voice2_from':   'Córdoba',
    'landing.voice2_role':   'Indie dev',
    'landing.voice3':        '"El canvas visual es un sueño. Por fin puedo concentrarme en crear, no en configurar."',
    'landing.voice3_from':   'Montevideo',
    'landing.voice3_role':   'Animador 2D',

    'landing.donate_label':      'Apoyar el proyecto',
    'landing.donate_p1':         'RigFlow es <strong>completamente gratis</strong>. Sin planes, sin paywalls, sin features bloqueadas.',
    'landing.donate_p2':         'Si te resulta útil y querés que siga creciendo, podés apoyar el desarrollo con lo que quieras donar. Cada contribución permite dedicar más tiempo a nuevas features y mejoras.',
    'landing.donate_tag':        'Donación voluntaria · único pago',
    'landing.donate_heading':    'Poné<br>lo que<br><span>quieras.</span>',
    'landing.donate_body':       'No hay monto mínimo ni monto correcto. Un café, lo que tengas, o nada. Vas a poder ingresar el monto que quieras al hacer clic.',
    'landing.donate_sug_label':  'Sugerencias',
    'landing.donate_custom':     'Lo que quieras →',
    'landing.donate_cta':        'Apoyar RigFlow →',
    'landing.donate_perks_head': 'Qué recibís',
    'landing.perk1':             'Tu nombre en los créditos de la app',
    'landing.perk2':             'Posibilidad de sugerir features directamente',
    'landing.perk3':             'Tus sugerencias tienen más peso en el roadmap',
    'landing.perk4':             'La satisfacción de apoyar software libre e independiente',
    'landing.donate_note':       'El pago se procesa de forma segura a través de Lemon Squeezy.<br>No guardamos datos de pago. Podés donar desde cualquier parte del mundo.',
    'landing.donate_footer_strong': 'Si no podés donar, usala igual.',
    'landing.donate_footer_text':   'Contársela a alguien que le pueda servir también ayuda al proyecto.',

    'landing.cta_eyebrow':   'Software libre · sin registro · sin límites',
    'landing.cta_h2':        'Animate a<br><span>animar.</span>',
    'landing.cta_sub':       'Corre en tu navegador. Tus archivos nunca salen de tu máquina.',
    'landing.cta_btn':       'Abrir RigFlow →',
    'landing.cta_btn2':      'Apoyar el proyecto',

    'landing.footer_copy':   'RigFlow © 2025 · Software libre',
    'landing.footer_source': 'Código fuente',
    'landing.footer_terms':  'Términos',
    'landing.footer_contact':'Contacto',

    // ── DASHBOARD ─────────────────────────────────────────────────────
    'dash.greeting_h1':      'Tu estudio de animación',
    'dash.greeting_sub':     'Creá personajes y escenas — todo se guarda en este navegador.',
    'dash.note_label':       'NOTA',
    'dash.note_text':        'Tus archivos se guardan en este navegador. Para usar en otra PC, exportá el personaje o escena desde el editor correspondiente. Arrastrá archivos',
    'dash.note_ext':         'acá para importarlos.',
    'dash.new_scene':        'Nueva escena',
    'dash.stat_scenes':      'Escenas',
    'dash.stat_chars':       'Personajes',
    'dash.stat_in_lib':      'en tu biblioteca',
    'dash.stat_duration':    'Duración total',
    'dash.stat_of_anim':     'de animación',
    'dash.my_scenes':        'Mis escenas',
    'dash.my_chars':         'Mis personajes',
    'dash.refresh':          '↻ Actualizar',
    'dash.loading_scenes':   'Cargando tus escenas...',
    'dash.loading_chars':    'Cargando tus personajes...',
    'dash.quick_actions':    'Acciones rápidas',
    'dash.qa_scene_label':   'Editor de escenas',
    'dash.qa_scene_sub':     'Crea y anima tus escenas',
    'dash.qa_char_label':    'Editor de personajes',
    'dash.qa_char_sub':      'Diseña y rig tu personaje',
    'dash.qa_landing':       'Landing page',
    'dash.drop_import':      'SOLTÁ PARA IMPORTAR',
    // JS dynamic strings
    'dash.scenes_saved_1':   'escena guardada',
    'dash.scenes_saved_n':   'escenas guardadas',
    'dash.no_scenes':        'No hay escenas aún.',
    'dash.create_first_scene': 'Crear primera escena →',
    'dash.no_chars':         'No hay personajes aún.',
    'dash.create_first_char':  'Crear primer personaje →',
    'dash.parts':            'partes',
    'dash.anims':            'animaciones',
    'dash.btn_open':         'ABRIR',
    'dash.btn_delete':       '✕',
    'dash.char_singular':    'personaje',
    'dash.char_plural':      'personajes',
    'dash.err_read_lib':     'Error al leer la biblioteca.',
    'dash.err_no_scene':     'No se encontró la escena.',
    'dash.err_open_scene':   'Error al abrir la escena: ',
    'dash.err_no_char':      'No se encontró el personaje.',
    'dash.err_open_char':    'Error al abrir el personaje: ',
    'dash.confirm_del_scene':'¿Eliminar esta escena? No se puede deshacer.',
    'dash.confirm_del_char': '¿Eliminar este personaje? No se puede deshacer.',
    'dash.subscribe_err':    'Ingresá un email válido',
    'dash.subscribe_ok':     '✓ ¡Gracias! Te avisaremos cuando haya novedades.',
    'dash.subscribe_btn':    'SUSCRIBIRME',

    // ── RIG EDITOR ────────────────────────────────────────────────────
    'rig.tab_edit':          '① EDITAR',
    'rig.tab_animate':       '② ANIMATE',
    'rig.tab_head':          '③ HEAD',
    'rig.tab_parts':         '④ PARTES',
    'rig.live':              'LIVE',
    'rig.menu_char':         'PERSONAJE ▾',
    'rig.menu_char_file':    'ARCHIVO',
    'rig.save_lib':          '📌 Guardar en biblioteca',
    'rig.view_example':      '👁 Ver personaje ejemplo',
    'rig.import_rfchar':     '⬆ Importar .rfchar',
    'rig.export_rfchar':     '⬇ Exportar .rfchar',
    'rig.menu_anim':         'ANIMACIÓN ▾',
    'rig.import_json':       '⬆ Importar .json',
    'rig.export_json':       '⬇ Exportar .json',
    'rig.menu_export':       'EXPORTAR ▾',
    'rig.export_engines':    'FORMATOS DE MOTOR',
    'rig.zoom':              'ZOOM',
    'rig.mark_pivot':        'Marcá el PIVOT',
    'rig.attach_note':       'Arrastrá la parte — el ATTACH se calcula solo',
    'rig.transform':         'TRANSFORMAR',
    'rig.move':              'Mover',
    'rig.rotate':            'Rotar',
    'rig.mirror':            'ESPEJO',
    'rig.flip_h':            'Invertir horizontal',
    'rig.flip_v':            'Invertir vertical',
    'rig.control_pts':       'PUNTOS DE CONTROL',
    'rig.mark_pivot_btn':    'Marcar Pivot…',
    'rig.select_part':       'SELECCIONÁ UNA PARTE',
    'rig.mood_normal':       'NORMAL',
    'rig.mood_happy':        'FELIZ',
    'rig.mood_sad':          'TRISTE',
    'rig.mood_angry':        'ENOJADO',
    'rig.mood_crying':       'LLORA',
    'rig.mood_sprites':      'SPRITES DEL MOOD —',
    'rig.speed':             'VELOCIDAD',
    'rig.active_mood':       'MOOD ACTIVO',
    'rig.talking':           'HABLANDO',
    'rig.how_works':         'Cómo funciona:',
    'rig.preview':           'PREVIEW',
    'rig.create_anim':       '✦ CREAR ANIMACIÓN',
    'rig.workflow':          'Flujo de trabajo:',
    'rig.save_pose':         '＋ Guardar pose',
    'rig.preview_btn':       '▶ Preview',
    'rig.new_anim':          '⊕ Nueva',
    'rig.layer_order':       '⊞ Orden de capas',
    'rig.preset_anims':      '▶ Animaciones predefinidas',
    'rig.add_frame':         '⊕ FRAME',
    'rig.live_btn':          '● LIVE',
    'rig.sort':              '↕ SORT',
    'rig.modal_save_title':  'GUARDAR EN BIBLIOTECA',
    'rig.modal_close':       '✕ CERRAR',
    'rig.char_name_placeholder': 'Nombre del personaje',
    'rig.cancel':            'Cancelar',
    'rig.save_btn':          '📌 GUARDAR',
    'rig.export_char_title': 'EXPORTAR PERSONAJE',
    'rig.export_char_json':  'JSON del personaje',
    'rig.close':             'Cerrar',
    'rig.download_rfchar':   '⬇ DESCARGAR .rfchar',
    'rig.copy_json':         '⎘ COPIAR JSON',
    'rig.import_char_title': 'IMPORTAR PERSONAJE',
    'rig.char_file_label':   'Archivo del personaje (.rfchar o .json)',
    'rig.browse':            '📁 Examinar archivo',
    'rig.no_file':           'Ningún archivo seleccionado',
    'rig.accept':            '✓ ACEPTAR',
    'rig.export_anim_title': 'EXPORTAR ANIMACIÓN',
    'rig.export_anim_json':  'JSON de la animación activa',
    'rig.download_json':     '⬇ DESCARGAR .json',
    'rig.import_anim_title': 'IMPORTAR ANIMACIÓN',
    'rig.anim_file_label':   'Archivo de animación (.json)',
    'rig.import_btn':        '⬆ IMPORTAR',
    'rig.unsaved':           'Progreso sin guardar',
    'rig.restore':           'RESTAURAR',

    // ── SCENE EDITOR ──────────────────────────────────────────────────
    'scene.import_menu':     '⊕ IMPORTAR ▾',
    'scene.section_char':    'PERSONAJE',
    'scene.import_rfchar':   '⊕ Personaje .rfchar',
    'scene.section_bg':      'FONDO',
    'scene.import_bg_img':   '🖼 Imagen de fondo',
    'scene.import_bg_vid':   '🎥 Video de fondo',
    'scene.section_timeline':'TIMELINE',
    'scene.import_anims':    '🎞 Pack de animaciones',
    'scene.import_png':      '🖼 PNG / GIF',
    'scene.import_audio':    '🔊 Audio',
    'scene.import_video':    '🎥 Video (pista)',
    'scene.menu_scene':      'ESCENA ▾',
    'scene.local_lib':       'BIBLIOTECA LOCAL',
    'scene.save_lib':        '📌 Guardar en biblioteca',
    'scene.section_file':    'ARCHIVO',
    'scene.export_rfscene':  '💾 Exportar .rfscene',
    'scene.open_rfscene':    '📂 Abrir .rfscene',
    'scene.stop':            '■',
    'scene.seek_start':      '⏮',
    'scene.render_btn':      '🎬 RENDER',
    'scene.go_char':         '🎭 PERSONAJE',
    'scene.chars_panel':     'PERSONAJES',
    'scene.mode_pos':        'POSICIONAR',
    'scene.mode_mark':       'MARCAR DESTINO',
    'scene.canvas_hint':     'Cargá personajes para comenzar',
    'scene.add_char_hint':   'Añadí un personaje<br>desde la biblioteca<br>o importá un',
    'scene.mode_label':      'MODO: POSICIONAR',
    'scene.cancel_wizard':   '✕ Cancelar',
    'scene.prop_idle':       'Seleccioná un personaje<br>o un bloque en la timeline',
    'scene.acc_char':        '🎭 PERSONAJE',
    'scene.prop_block':      'BLOQUE ·',
    'scene.prop_start':      'Inicio',
    'scene.prop_dur':        'Duración',
    'scene.fade_opacity':    'FADE DE OPACIDAD',
    'scene.reset':           '✕ reset',
    'scene.final':           'Final',
    'scene.block_scale':     'ESCALA DEL BLOQUE',
    'scene.direction':       'Dirección',
    'scene.talk':            'Hablar',
    'scene.block_mood':      'ÁNIMO DEL BLOQUE',
    'scene.anim_section':    'ANIMACIÓN',
    'scene.mode_label2':     'Modo',
    'scene.loop':            'Loop',
    'scene.reps':            'Repeticiones',
    'scene.speed_label':     'Velocidad',
    'scene.bob':             'Bob',
    'scene.start_pos':       'POSICIÓN INICIAL',
    'scene.dest':            'DESTINO',
    'scene.mark_canvas':     '📍 MARCAR EN CANVAS',
    'scene.no_head_sprites': 'Este personaje no tiene sprites de cabeza cargados.<br>Usá la pestaña <b style="color:var(--acc3)">④ HEAD</b> en el ensamblador.',
    'scene.select_char':     'Seleccioná un personaje primero',
    'scene.mood':            'ESTADO DE ÁNIMO',
    'scene.mood_normal_lbl': 'normal',
    'scene.mood_happy_lbl':  'feliz',
    'scene.mood_sad_lbl':    'triste',
    'scene.mood_angry_lbl':  'enojado',
    'scene.mood_crying_lbl': 'llora',
    'scene.acc_head':        '😶 CABEZA',
    'scene.acc_parts':       '⑤ PARTES',
    'scene.tl_add':          '⊕',
    'scene.render_title':    '🎬 EXPORTAR VIDEO',
    'scene.res_label':       'RESOLUCIÓN',
    'scene.fps_label':       'FPS',
    'scene.bitrate_label':   'BITRATE',
    'scene.bitrate_good':    '4 Mbps (buena calidad)',
    'scene.bitrate_high':    '8 Mbps (alta calidad)',
    'scene.bitrate_max':     '16 Mbps (máxima calidad)',
    'scene.render_ready':    'Listo para exportar.',
    'scene.render_export':   '▶ EXPORTAR',
    'scene.render_cancel':   'CANCELAR',
    'scene.render_compat':   '⚠ Tu navegador no soporta WebCodecs (requiere Chrome/Edge 94+).<br>Se exportará una secuencia de frames PNG en ZIP para procesar en DaVinci Resolve, Premiere, etc.',
    'scene.render_no_muxer': '⚠ Librería mp4-muxer no cargada. Verificá tu conexión a internet.<br>Se usará el fallback PNG ZIP.',
    'scene.modal_save_title':'GUARDAR EN BIBLIOTECA',
    'scene.modal_close':     '✕ CERRAR',
    'scene.scene_name':      'Nombre de la escena',
    'scene.scene_placeholder':'Ej: Escena intro, Diálogo cap. 1…',
    'scene.cancel':          'Cancelar',
    'scene.save_btn':        '📌 GUARDAR',
    'scene.tip_del':         'Tip: seleccioná un bloque y presioná <b>Supr</b> para eliminarlo',
    'scene.split':           '✂ Partir en el playhead',
    'scene.mark_dest_toast': 'Clic → marca destino',
    'scene.block_popup_title':'ACCIÓN',
    'scene.del_block':       '✕ BORRAR',
    'scene.ok':              'OK',
  },

  en: {
    // ── NAV / TOPBAR ──────────────────────────────────────────────────
    'nav.home':              '← Home',
    'nav.how':               'How it works',
    'nav.tutorials':         'Tutorials',
    'nav.support':           'Support',
    'nav.open_app':          'Open app →',
    'nav.go_home':           'Back to home',
    'nav.studio':            'Studio',
    'nav.panel':             'Dashboard',
    'nav.scene_editor':      'Scene Editor',
    'nav.char_editor':       'Character Editor',
    'nav.resources':         'Resources',
    'nav.assets':            'Assets',
    'nav.soon':              'Soon',

    // ── LANDING ───────────────────────────────────────────────────────
    'landing.eyebrow':       'Free software · 1,284 active animators',
    'landing.h1':            'Animate<br>your<br><span>2D</span><br>characters.',
    'landing.body':          'Import your sprites, compose the scene on a visual canvas and export your animation ready to use. From zero to production in minutes. No code.',
    'landing.badge':         '100% free · no sign-up · no limits',
    'landing.cta_open':      'Open RigFlow →',
    'landing.cta_tutorials': 'View tutorials',
    'landing.note':          'Runs in your browser · your files never leave your machine',
    'landing.film_label':    'Scene Editor · scene_01.mf',
    'landing.film_layers':   'Layers',
    'landing.film_props':    'Props',

    'landing.how_label':     'How it works · 3 steps',
    'landing.step1_num':     '— 01',
    'landing.step1_title':   'Import your sprites',
    'landing.step1_desc':    'Upload your images and rig your character in minutes with the visual editor.',
    'landing.step2_num':     '— 02',
    'landing.step2_title':   'Compose the scene',
    'landing.step2_desc':    'Position, animate and control every element directly on the canvas. No code.',
    'landing.step3_num':     '— 03',
    'landing.step3_title':   'Export and use',
    'landing.step3_desc':    'Download as GIF, spritesheet or JSON ready for Unity, Godot or Phaser. Instantly.',

    'landing.voices_label':  'What they say',
    'landing.voice1':        '"Finally a tool that doesn\'t require a degree to animate a character."',
    'landing.voice1_from':   'Buenos Aires',
    'landing.voice1_role':   'Designer',
    'landing.voice2':        '"I exported my first spritesheet in 20 minutes. It used to take hours with other tools."',
    'landing.voice2_from':   'Córdoba',
    'landing.voice2_role':   'Indie dev',
    'landing.voice3':        '"The visual canvas is a dream. I can finally focus on creating, not configuring."',
    'landing.voice3_from':   'Montevideo',
    'landing.voice3_role':   '2D Animator',

    'landing.donate_label':      'Support the project',
    'landing.donate_p1':         'RigFlow is <strong>completely free</strong>. No plans, no paywalls, no locked features.',
    'landing.donate_p2':         'If you find it useful and want it to keep growing, you can support the development with whatever you\'d like to donate. Every contribution allows more time to be dedicated to new features and improvements.',
    'landing.donate_tag':        'Voluntary donation · one-time payment',
    'landing.donate_heading':    'Pay<br>what<br><span>you want.</span>',
    'landing.donate_body':       'There is no minimum or "right" amount. A coffee, whatever you have, or nothing. You\'ll be able to enter any amount when you click.',
    'landing.donate_sug_label':  'Suggestions',
    'landing.donate_custom':     'Whatever you want →',
    'landing.donate_cta':        'Support RigFlow →',
    'landing.donate_perks_head': 'What you get',
    'landing.perk1':             'Your name in the app credits',
    'landing.perk2':             'Ability to suggest features directly',
    'landing.perk3':             'Your suggestions carry more weight on the roadmap',
    'landing.perk4':             'The satisfaction of supporting free and independent software',
    'landing.donate_note':       'Payment is securely processed through Lemon Squeezy.<br>We don\'t store payment data. You can donate from anywhere in the world.',
    'landing.donate_footer_strong': 'If you can\'t donate, use it anyway.',
    'landing.donate_footer_text':   'Sharing it with someone who might find it useful also helps the project.',

    'landing.cta_eyebrow':   'Free software · no sign-up · no limits',
    'landing.cta_h2':        'Start<br><span>animating.</span>',
    'landing.cta_sub':       'Runs in your browser. Your files never leave your machine.',
    'landing.cta_btn':       'Open RigFlow →',
    'landing.cta_btn2':      'Support the project',

    'landing.footer_copy':   'RigFlow © 2025 · Free software',
    'landing.footer_source': 'Source code',
    'landing.footer_terms':  'Terms',
    'landing.footer_contact':'Contact',

    // ── DASHBOARD ─────────────────────────────────────────────────────
    'dash.greeting_h1':      'Your animation studio',
    'dash.greeting_sub':     'Create characters and scenes — everything is saved in this browser.',
    'dash.note_label':       'NOTE',
    'dash.note_text':        'Your files are saved in this browser. To use on another PC, export the character or scene from the corresponding editor. Drop files',
    'dash.note_ext':         'here to import them.',
    'dash.new_scene':        'New scene',
    'dash.stat_scenes':      'Scenes',
    'dash.stat_chars':       'Characters',
    'dash.stat_in_lib':      'in your library',
    'dash.stat_duration':    'Total duration',
    'dash.stat_of_anim':     'of animation',
    'dash.my_scenes':        'My scenes',
    'dash.my_chars':         'My characters',
    'dash.refresh':          '↻ Refresh',
    'dash.loading_scenes':   'Loading your scenes...',
    'dash.loading_chars':    'Loading your characters...',
    'dash.quick_actions':    'Quick actions',
    'dash.qa_scene_label':   'Scene Editor',
    'dash.qa_scene_sub':     'Create and animate your scenes',
    'dash.qa_char_label':    'Character Editor',
    'dash.qa_char_sub':      'Design and rig your character',
    'dash.qa_landing':       'Landing page',
    'dash.drop_import':      'DROP TO IMPORT',
    // JS dynamic strings
    'dash.scenes_saved_1':   'saved scene',
    'dash.scenes_saved_n':   'saved scenes',
    'dash.no_scenes':        'No scenes yet.',
    'dash.create_first_scene': 'Create first scene →',
    'dash.no_chars':         'No characters yet.',
    'dash.create_first_char':  'Create first character →',
    'dash.parts':            'parts',
    'dash.anims':            'animations',
    'dash.btn_open':         'OPEN',
    'dash.btn_delete':       '✕',
    'dash.char_singular':    'character',
    'dash.char_plural':      'characters',
    'dash.err_read_lib':     'Error reading the library.',
    'dash.err_no_scene':     'Scene not found.',
    'dash.err_open_scene':   'Error opening scene: ',
    'dash.err_no_char':      'Character not found.',
    'dash.err_open_char':    'Error opening character: ',
    'dash.confirm_del_scene':'Delete this scene? This cannot be undone.',
    'dash.confirm_del_char': 'Delete this character? This cannot be undone.',
    'dash.subscribe_err':    'Please enter a valid email',
    'dash.subscribe_ok':     '✓ Thanks! We\'ll notify you when there\'s news.',
    'dash.subscribe_btn':    'SUBSCRIBE',

    // ── RIG EDITOR ────────────────────────────────────────────────────
    'rig.tab_edit':          '① EDIT',
    'rig.tab_animate':       '② ANIMATE',
    'rig.tab_head':          '③ HEAD',
    'rig.tab_parts':         '④ PARTS',
    'rig.live':              'LIVE',
    'rig.menu_char':         'CHARACTER ▾',
    'rig.menu_char_file':    'FILE',
    'rig.save_lib':          '📌 Save to library',
    'rig.view_example':      '👁 View example character',
    'rig.import_rfchar':     '⬆ Import .rfchar',
    'rig.export_rfchar':     '⬇ Export .rfchar',
    'rig.menu_anim':         'ANIMATION ▾',
    'rig.import_json':       '⬆ Import .json',
    'rig.export_json':       '⬇ Export .json',
    'rig.menu_export':       'EXPORT ▾',
    'rig.export_engines':    'ENGINE FORMATS',
    'rig.zoom':              'ZOOM',
    'rig.mark_pivot':        'Mark the PIVOT',
    'rig.attach_note':       'Drag the part — ATTACH is calculated automatically',
    'rig.transform':         'TRANSFORM',
    'rig.move':              'Move',
    'rig.rotate':            'Rotate',
    'rig.mirror':            'MIRROR',
    'rig.flip_h':            'Flip horizontal',
    'rig.flip_v':            'Flip vertical',
    'rig.control_pts':       'CONTROL POINTS',
    'rig.mark_pivot_btn':    'Mark Pivot…',
    'rig.select_part':       'SELECT A PART',
    'rig.mood_normal':       'NORMAL',
    'rig.mood_happy':        'HAPPY',
    'rig.mood_sad':          'SAD',
    'rig.mood_angry':        'ANGRY',
    'rig.mood_crying':       'CRYING',
    'rig.mood_sprites':      'MOOD SPRITES —',
    'rig.speed':             'SPEED',
    'rig.active_mood':       'ACTIVE MOOD',
    'rig.talking':           'TALKING',
    'rig.how_works':         'How it works:',
    'rig.preview':           'PREVIEW',
    'rig.create_anim':       '✦ CREATE ANIMATION',
    'rig.workflow':          'Workflow:',
    'rig.save_pose':         '＋ Save pose',
    'rig.preview_btn':       '▶ Preview',
    'rig.new_anim':          '⊕ New',
    'rig.layer_order':       '⊞ Layer order',
    'rig.preset_anims':      '▶ Preset animations',
    'rig.add_frame':         '⊕ FRAME',
    'rig.live_btn':          '● LIVE',
    'rig.sort':              '↕ SORT',
    'rig.modal_save_title':  'SAVE TO LIBRARY',
    'rig.modal_close':       '✕ CLOSE',
    'rig.char_name_placeholder': 'Character name',
    'rig.cancel':            'Cancel',
    'rig.save_btn':          '📌 SAVE',
    'rig.export_char_title': 'EXPORT CHARACTER',
    'rig.export_char_json':  'Character JSON',
    'rig.close':             'Close',
    'rig.download_rfchar':   '⬇ DOWNLOAD .rfchar',
    'rig.copy_json':         '⎘ COPY JSON',
    'rig.import_char_title': 'IMPORT CHARACTER',
    'rig.char_file_label':   'Character file (.rfchar or .json)',
    'rig.browse':            '📁 Browse file',
    'rig.no_file':           'No file selected',
    'rig.accept':            '✓ ACCEPT',
    'rig.export_anim_title': 'EXPORT ANIMATION',
    'rig.export_anim_json':  'Active animation JSON',
    'rig.download_json':     '⬇ DOWNLOAD .json',
    'rig.import_anim_title': 'IMPORT ANIMATION',
    'rig.anim_file_label':   'Animation file (.json)',
    'rig.import_btn':        '⬆ IMPORT',
    'rig.unsaved':           'Unsaved progress',
    'rig.restore':           'RESTORE',

    // ── SCENE EDITOR ──────────────────────────────────────────────────
    'scene.import_menu':     '⊕ IMPORT ▾',
    'scene.section_char':    'CHARACTER',
    'scene.import_rfchar':   '⊕ Character .rfchar',
    'scene.section_bg':      'BACKGROUND',
    'scene.import_bg_img':   '🖼 Background image',
    'scene.import_bg_vid':   '🎥 Background video',
    'scene.section_timeline':'TIMELINE',
    'scene.import_anims':    '🎞 Animation pack',
    'scene.import_png':      '🖼 PNG / GIF',
    'scene.import_audio':    '🔊 Audio',
    'scene.import_video':    '🎥 Video (track)',
    'scene.menu_scene':      'SCENE ▾',
    'scene.local_lib':       'LOCAL LIBRARY',
    'scene.save_lib':        '📌 Save to library',
    'scene.section_file':    'FILE',
    'scene.export_rfscene':  '💾 Export .rfscene',
    'scene.open_rfscene':    '📂 Open .rfscene',
    'scene.stop':            '■',
    'scene.seek_start':      '⏮',
    'scene.render_btn':      '🎬 RENDER',
    'scene.go_char':         '🎭 CHARACTER',
    'scene.chars_panel':     'CHARACTERS',
    'scene.mode_pos':        'POSITION',
    'scene.mode_mark':       'MARK DESTINATION',
    'scene.canvas_hint':     'Load characters to begin',
    'scene.add_char_hint':   'Add a character<br>from the library<br>or import a',
    'scene.mode_label':      'MODE: POSITION',
    'scene.cancel_wizard':   '✕ Cancel',
    'scene.prop_idle':       'Select a character<br>or a block in the timeline',
    'scene.acc_char':        '🎭 CHARACTER',
    'scene.prop_block':      'BLOCK ·',
    'scene.prop_start':      'Start',
    'scene.prop_dur':        'Duration',
    'scene.fade_opacity':    'OPACITY FADE',
    'scene.reset':           '✕ reset',
    'scene.final':           'End',
    'scene.block_scale':     'BLOCK SCALE',
    'scene.direction':       'Direction',
    'scene.talk':            'Talk',
    'scene.block_mood':      'BLOCK MOOD',
    'scene.anim_section':    'ANIMATION',
    'scene.mode_label2':     'Mode',
    'scene.loop':            'Loop',
    'scene.reps':            'Repetitions',
    'scene.speed_label':     'Speed',
    'scene.bob':             'Bob',
    'scene.start_pos':       'START POSITION',
    'scene.dest':            'DESTINATION',
    'scene.mark_canvas':     '📍 MARK ON CANVAS',
    'scene.no_head_sprites': 'This character has no head sprites loaded.<br>Use the <b style="color:var(--acc3)">③ HEAD</b> tab in the assembler.',
    'scene.select_char':     'Select a character first',
    'scene.mood':            'MOOD',
    'scene.mood_normal_lbl': 'normal',
    'scene.mood_happy_lbl':  'happy',
    'scene.mood_sad_lbl':    'sad',
    'scene.mood_angry_lbl':  'angry',
    'scene.mood_crying_lbl': 'crying',
    'scene.acc_head':        '😶 HEAD',
    'scene.acc_parts':       '⑤ PARTS',
    'scene.tl_add':          '⊕',
    'scene.render_title':    '🎬 EXPORT VIDEO',
    'scene.res_label':       'RESOLUTION',
    'scene.fps_label':       'FPS',
    'scene.bitrate_label':   'BITRATE',
    'scene.bitrate_good':    '4 Mbps (good quality)',
    'scene.bitrate_high':    '8 Mbps (high quality)',
    'scene.bitrate_max':     '16 Mbps (maximum quality)',
    'scene.render_ready':    'Ready to export.',
    'scene.render_export':   '▶ EXPORT',
    'scene.render_cancel':   'CANCEL',
    'scene.render_compat':   '⚠ Your browser does not support WebCodecs (requires Chrome/Edge 94+).<br>A PNG frame sequence in ZIP will be exported for processing in DaVinci Resolve, Premiere, etc.',
    'scene.render_no_muxer': '⚠ mp4-muxer library not loaded. Check your internet connection.<br>PNG ZIP fallback will be used.',
    'scene.modal_save_title':'SAVE TO LIBRARY',
    'scene.modal_close':     '✕ CLOSE',
    'scene.scene_name':      'Scene name',
    'scene.scene_placeholder':'E.g.: Intro scene, Chapter 1 dialogue…',
    'scene.cancel':          'Cancel',
    'scene.save_btn':        '📌 SAVE',
    'scene.tip_del':         'Tip: select a block and press <b>Del</b> to remove it',
    'scene.split':           '✂ Split at playhead',
    'scene.mark_dest_toast': 'Click → marks destination',
    'scene.block_popup_title':'ACTION',
    'scene.del_block':       '✕ DELETE',
    'scene.ok':              'OK',
  }
};

// ── Core i18n engine ──────────────────────────────────────────────────────────

const I18N_STORAGE_KEY = 'rigflow_lang';

/** Returns current language ('es' or 'en') */
function i18nGetLang() {
  return localStorage.getItem(I18N_STORAGE_KEY) || 'es';
}

/** Sets language and re-applies translations */
function i18nSetLang(lang) {
  if (!RIGFLOW_I18N[lang]) return;
  localStorage.setItem(I18N_STORAGE_KEY, lang);
  document.documentElement.lang = lang;
  i18nApply();
  // Update toggle buttons
  document.querySelectorAll('.i18n-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.lang === lang);
  });
}

/** Translate a key for the current language */
function t(key) {
  const lang = i18nGetLang();
  return (RIGFLOW_I18N[lang] && RIGFLOW_I18N[lang][key]) ||
         (RIGFLOW_I18N['es'] && RIGFLOW_I18N['es'][key]) ||
         key;
}

/** Walk the DOM and apply translations to all [data-i18n] elements */
function i18nApply() {
  document.querySelectorAll('[data-i18n]').forEach(el => {
    const key = el.dataset.i18n;
    const val = t(key);
    if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
      el.placeholder = val;
    } else {
      el.innerHTML = val;
    }
  });
  // Also handle title attribute overrides
  document.querySelectorAll('[data-i18n-title]').forEach(el => {
    el.title = t(el.dataset.i18nTitle);
  });
}

/** Inject the language toggle widget into a container element */
function i18nInjectToggle(container) {
  if (!container) return;
  const lang = i18nGetLang();
  const toggle = document.createElement('div');
  toggle.className = 'i18n-toggle';
  toggle.innerHTML = `
    <button class="i18n-btn${lang === 'es' ? ' active' : ''}" data-lang="es" onclick="i18nSetLang('es')" title="Español">ES</button>
    <button class="i18n-btn${lang === 'en' ? ' active' : ''}" data-lang="en" onclick="i18nSetLang('en')" title="English">EN</button>
  `;
  container.appendChild(toggle);
}

/** CSS for the toggle — injected once per page */
function i18nInjectStyles() {
  if (document.getElementById('i18n-styles')) return;
  const s = document.createElement('style');
  s.id = 'i18n-styles';
  s.textContent = `
    .i18n-toggle {
      display: flex;
      align-items: center;
      gap: 2px;
      border: 1px solid rgba(255,255,255,.1);
      padding: 2px;
      border-radius: 3px;
      flex-shrink: 0;
    }
    .i18n-btn {
      font-family: 'JetBrains Mono', monospace;
      font-size: .6rem;
      letter-spacing: .1em;
      padding: 4px 9px;
      background: transparent;
      border: none;
      color: rgba(232,228,220,.35);
      cursor: pointer;
      border-radius: 2px;
      text-transform: uppercase;
      transition: background .15s, color .15s;
    }
    .i18n-btn:hover { color: rgba(232,228,220,.7); }
    .i18n-btn.active {
      background: rgba(255,120,50,.15);
      color: #ff7832;
    }
  `;
  document.head.appendChild(s);
}

/** Bootstrap: inject styles, toggle and apply translations on DOMContentLoaded */
function i18nBootstrap(toggleContainerSelector) {
  i18nInjectStyles();
  const run = () => {
    const container = toggleContainerSelector
      ? document.querySelector(toggleContainerSelector)
      : null;
    i18nInjectToggle(container);
    i18nApply();
  };
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', run);
  } else {
    run();
  }
}
