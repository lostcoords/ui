// Written by bin/spec from spec/ and config/locales: do not edit.
export type Messages = { [key: string]: string | Messages }

export const locales: Record<string, Messages> = {
  "en": {
    "skip_link": {
      "label": "Skip to main content"
    },
    "spinner": {
      "label": "Loading…"
    },
    "dialog": {
      "cancel": "Cancel",
      "close": "Close %{title}"
    },
    "confirm": {
      "cancel": "Cancel",
      "close": "Close",
      "accept": "Confirm",
      "phrase": "Type {phrase} to confirm"
    },
    "menu": {
      "label": "Actions"
    },
    "combobox": {
      "empty": "No matches",
      "error": "Couldn't load options. Try again.",
      "remove": "Remove %{label}",
      "results": {
        "one": "%{count} option",
        "other": "%{count} options"
      }
    },
    "field": {
      "optional": "(optional)",
      "error_prefix": "Error: "
    },
    "error_summary": {
      "title": "There is a problem"
    },
    "unsaved": {
      "question": "Leave this page?",
      "description": "Your changes haven't been saved.",
      "accept": "Leave",
      "discard": "Discard your changes?",
      "discard_accept": "Discard"
    },
    "select_trigger": {
      "name": "%{label}: "
    },
    "sheet": {
      "expand": "Expand",
      "collapse": "Collapse"
    },
    "snap_sheet": {
      "resize": "Resize the sheet",
      "peek": "Sheet at peek height",
      "half": "Sheet at half height",
      "full": "Sheet at full height"
    },
    "toast": {
      "dismiss": "Dismiss",
      "undo": "Undo",
      "undo_available": "Undo is available."
    },
    "request": {
      "server": "Something went wrong on the server.",
      "network": "Couldn't connect to the server.",
      "offline": "You're offline. Changes can't be sent until you reconnect.",
      "reverted": "Your change wasn't saved.",
      "throttled": "Too many attempts. Wait a moment, then try again.",
      "retry": "Retry",
      "timeout": "The server took too long to answer.",
      "unavailable": "The service is paused. Try again in {time}.",
      "throttled_wait": "Too many attempts. Try again in {time}.",
      "session": "Your session expired. Reload the page to send it again. What you typed is lost, so copy it first.",
      "session_draft": "Your session expired. Reload the page to send it again. What you typed comes back.",
      "too_large": "That's too large to send.",
      "ready": "You can try again now.",
      "reload": "Reload"
    },
    "toc": {
      "label": "On this page"
    },
    "docs_shell": {
      "menu": "Menu",
      "sidebar": "Documentation sidebar"
    },
    "pager": {
      "label": "Pages",
      "previous": "Previous",
      "next": "Next"
    },
    "pagination": {
      "label": "Pagination",
      "previous": "Previous",
      "next": "Next",
      "page": "Page %{page}",
      "status": "Page %{page} of %{pages}"
    },
    "app_header": {
      "navigation": "Main"
    },
    "dock": {
      "close": "Close %{label}"
    },
    "breadcrumb": {
      "label": "Breadcrumb"
    },
    "button": {
      "waiting": "%{label} in %{seconds} s",
      "waiting_time": "%{label} in %{time}",
      "available": "%{label} is available"
    },
    "copy_button": {
      "label": "Copy",
      "share": "Share",
      "copied": "Copied",
      "retry": "Retry",
      "error": "Couldn't copy. Select the text and copy it manually.",
      "fallback": "Text to copy"
    },
    "emoji_picker": {
      "results": "%{count} emoji found",
      "loading": "Loading emoji",
      "load_error": "Couldn't load the emoji.",
      "retry": "Try Again",
      "recently_used": "Recently used",
      "search_label": "Search emoji",
      "search_placeholder": "Search emoji",
      "no_results": "No emoji found.",
      "search_results": "Search results",
      "categories_nav": "Emoji categories",
      "skin_tone": "Skin tone",
      "skin_tones": {
        "default": "Default",
        "light": "Light",
        "medium_light": "Medium-light",
        "medium": "Medium",
        "medium_dark": "Medium-dark",
        "dark": "Dark"
      },
      "categories": {
        "smileys_emotion": "Smileys & Emotion",
        "people_body": "People & Body",
        "animals_nature": "Animals & Nature",
        "food_drink": "Food & Drink",
        "travel_places": "Travel & Places",
        "activities": "Activities",
        "objects": "Objects",
        "symbols": "Symbols",
        "flags": "Flags"
      }
    },
    "search": {
      "recent": "Recent searches",
      "recent_results": "Recently opened",
      "forget": "Clear",
      "trigger": "Search…",
      "clear": "Clear Search",
      "cancel": "Cancel",
      "empty": "No results",
      "error": "Search is unavailable. Try again.",
      "results": {
        "one": "%{count} result",
        "other": "%{count} results"
      }
    },
    "stepper": {
      "done": "(completed)"
    },
    "form_steps": {
      "back": "Back",
      "next": "Next"
    },
    "reorder": {
      "handle": "Move %{item}",
      "instructions": "Press Space to pick an item up. Use the arrow keys to move it, Space to drop it and Escape to cancel.",
      "picked": "%{item} picked up. Position %{position} of %{count}.",
      "moved": "%{item} moved to position %{position} of %{count}.",
      "dropped": "%{item} dropped at position %{position} of %{count}.",
      "cancelled": "Move canceled. %{item} is back at position %{position} of %{count}."
    },
    "file_drop": {
      "uploading": "Uploading",
      "too_large": "{name} is over {max}.",
      "total_too_large": "{name} would take the files past {max} together.",
      "wrong_type": "{name} isn't a file type this field accepts.",
      "remove": "Remove {name}"
    },
    "avatar_upload": {
      "choose": "Choose Photo",
      "remove": "Remove Photo",
      "crop": "Crop Photo",
      "stage": "Photo position",
      "hint": "Drag to move the photo, and pinch or scroll to zoom. With the keyboard, the arrow keys move it and + and − zoom.",
      "zoom": "Zoom",
      "apply": "Use Photo",
      "unreadable": "This photo can't be previewed here. It uploads as it is.",
      "menu": "Profile photo",
      "change": "Change Photo",
      "zoom_out": "Zoom Out",
      "zoom_in": "Zoom In",
      "rotate_left": "Rotate Left",
      "rotate_right": "Rotate Right",
      "straighten": "Straighten"
    },
    "lazy_frame": {
      "loading": "Loading…",
      "error": "This couldn't load.",
      "retry": "Try Again",
      "open": "Open This Section"
    },
    "infinite_scroll": {
      "more": "Load More",
      "loaded": {
        "one": "%{count} more item loaded",
        "other": "%{count} more items loaded"
      },
      "failed": "More items couldn't load. Try again."
    },
    "hotkeys": {
      "title": "Keyboard shortcuts",
      "then": "then",
      "or": "or"
    },
    "table": {
      "select_all": "Select all rows",
      "select": "Select %{label}",
      "clear": "Clear Selection",
      "matching": "Select all %{count}",
      "all_selected": "All %{count} selected",
      "selected": {
        "one": "%{count} selected",
        "other": "%{count} selected"
      }
    },
    "theme": {
      "label": "Theme",
      "system": "System",
      "light": "Light",
      "dark": "Dark",
      "dark_theme": "Dark theme"
    },
    "kbd": {
      "command": "Command",
      "control": "Control",
      "option": "Option",
      "shift": "Shift",
      "up": "Up arrow",
      "down": "Down arrow",
      "left": "Left arrow",
      "right": "Right arrow"
    },
    "rating": {
      "star": {
        "one": "%{count} star",
        "other": "%{count} stars"
      },
      "clear": "No rating",
      "value": "%{value} out of %{max}"
    },
    "tag_input": {
      "remove": "Remove %{tag}",
      "added": "Added %{tag}",
      "removed": "Removed %{tag}",
      "duplicate": "%{tag} is already in the list",
      "full": "You can add %{count} at most"
    },
    "carousel": {
      "carousel": "carousel",
      "slide": "slide",
      "position": "%{index} of %{count}",
      "previous": "Previous slide",
      "next": "Next slide",
      "go_to": "Slide %{index}",
      "counter": "%{index} / %{count}"
    }
  },
  "es": {
    "skip_link": {
      "label": "Ir al contenido principal"
    },
    "spinner": {
      "label": "Cargando…"
    },
    "dialog": {
      "cancel": "Cancelar",
      "close": "Cerrar %{title}"
    },
    "confirm": {
      "cancel": "Cancelar",
      "close": "Cerrar",
      "accept": "Confirmar",
      "phrase": "Escribe {phrase} para confirmar"
    },
    "menu": {
      "label": "Acciones"
    },
    "combobox": {
      "empty": "Sin coincidencias",
      "error": "No se pudieron cargar las opciones. Inténtalo de nuevo.",
      "remove": "Quitar %{label}",
      "results": {
        "one": "%{count} opción",
        "other": "%{count} opciones"
      }
    },
    "field": {
      "optional": "(opcional)",
      "error_prefix": "Error: "
    },
    "error_summary": {
      "title": "Hay un problema"
    },
    "unsaved": {
      "question": "¿Salir de esta página?",
      "description": "Tus cambios no se han guardado.",
      "accept": "Salir",
      "discard": "¿Descartar los cambios?",
      "discard_accept": "Descartar"
    },
    "select_trigger": {
      "name": "%{label}: "
    },
    "sheet": {
      "expand": "Expandir",
      "collapse": "Contraer"
    },
    "snap_sheet": {
      "resize": "Cambiar el tamaño de la hoja",
      "peek": "Hoja a la altura mínima",
      "half": "Hoja a media altura",
      "full": "Hoja a toda altura"
    },
    "toast": {
      "dismiss": "Cerrar",
      "undo": "Deshacer",
      "undo_available": "Se puede deshacer."
    },
    "request": {
      "server": "Algo ha fallado en el servidor.",
      "network": "No se ha podido conectar con el servidor.",
      "offline": "No tienes conexión. Los cambios no se enviarán hasta que vuelvas a conectarte.",
      "reverted": "Tu cambio no se ha guardado.",
      "throttled": "Demasiados intentos. Espera un momento y vuelve a intentarlo.",
      "retry": "Reintentar",
      "timeout": "El servidor ha tardado demasiado en responder.",
      "unavailable": "El servicio está en pausa. Vuelve a intentarlo en {time}.",
      "throttled_wait": "Demasiados intentos. Vuelve a intentarlo en {time}.",
      "session": "Tu sesión ha caducado. Recarga la página para enviarlo de nuevo. Lo que has escrito se pierde, así que cópialo antes.",
      "session_draft": "Tu sesión ha caducado. Recarga la página para enviarlo de nuevo. Lo que has escrito vuelve.",
      "too_large": "Es demasiado grande para enviarlo.",
      "ready": "Ya puedes volver a intentarlo.",
      "reload": "Recargar"
    },
    "toc": {
      "label": "En esta página"
    },
    "docs_shell": {
      "menu": "Menú",
      "sidebar": "Barra lateral de la documentación"
    },
    "pager": {
      "label": "Páginas",
      "previous": "Anterior",
      "next": "Siguiente"
    },
    "pagination": {
      "label": "Paginación",
      "previous": "Anterior",
      "next": "Siguiente",
      "page": "Página %{page}",
      "status": "Página %{page} de %{pages}"
    },
    "app_header": {
      "navigation": "Principal"
    },
    "dock": {
      "close": "Cerrar %{label}"
    },
    "breadcrumb": {
      "label": "Ruta de navegación"
    },
    "button": {
      "waiting": "%{label} en %{seconds} s",
      "waiting_time": "%{label} en %{time}",
      "available": "%{label} ya está disponible"
    },
    "copy_button": {
      "label": "Copiar",
      "share": "Compartir",
      "copied": "Copiado",
      "retry": "Reintentar",
      "error": "No se ha podido copiar. Selecciona el texto y cópialo manualmente.",
      "fallback": "Texto para copiar"
    },
    "emoji_picker": {
      "results": "Emojis encontrados: %{count}",
      "loading": "Cargando emojis",
      "load_error": "No se han podido cargar los emojis.",
      "retry": "Reintentar",
      "recently_used": "Usados recientemente",
      "search_label": "Buscar emoji",
      "search_placeholder": "Buscar emoji",
      "no_results": "No se han encontrado emojis.",
      "search_results": "Resultados",
      "categories_nav": "Categorías de emojis",
      "skin_tone": "Tono de piel",
      "skin_tones": {
        "default": "Predeterminado",
        "light": "Claro",
        "medium_light": "Medio claro",
        "medium": "Medio",
        "medium_dark": "Medio oscuro",
        "dark": "Oscuro"
      },
      "categories": {
        "smileys_emotion": "Emoticonos y emociones",
        "people_body": "Personas y cuerpo",
        "animals_nature": "Animales y naturaleza",
        "food_drink": "Comida y bebida",
        "travel_places": "Viajes y lugares",
        "activities": "Actividades",
        "objects": "Objetos",
        "symbols": "Símbolos",
        "flags": "Banderas"
      }
    },
    "search": {
      "recent": "Búsquedas recientes",
      "recent_results": "Abiertos recientemente",
      "forget": "Borrar",
      "trigger": "Buscar…",
      "clear": "Borrar búsqueda",
      "cancel": "Cancelar",
      "empty": "Sin resultados",
      "error": "La búsqueda no está disponible. Inténtalo de nuevo.",
      "results": {
        "one": "%{count} resultado",
        "other": "%{count} resultados"
      }
    },
    "stepper": {
      "done": "(completado)"
    },
    "form_steps": {
      "back": "Atrás",
      "next": "Siguiente"
    },
    "reorder": {
      "handle": "Mover %{item}",
      "instructions": "Pulsa Espacio para coger un elemento. Usa las flechas para moverlo, Espacio para soltarlo y Escape para cancelar.",
      "picked": "Has cogido %{item}. Posición %{position} de %{count}.",
      "moved": "Has movido %{item} a la posición %{position} de %{count}.",
      "dropped": "Has soltado %{item} en la posición %{position} de %{count}.",
      "cancelled": "Movimiento cancelado. %{item} vuelve a la posición %{position} de %{count}."
    },
    "file_drop": {
      "uploading": "Subiendo",
      "too_large": "{name} supera {max}.",
      "total_too_large": "{name} haría que los archivos superaran {max} en total.",
      "wrong_type": "{name} no es un tipo que acepte este campo.",
      "remove": "Quitar {name}"
    },
    "avatar_upload": {
      "choose": "Elegir una foto",
      "remove": "Quitar la foto",
      "crop": "Recortar la foto",
      "stage": "Posición de la foto",
      "hint": "Arrastra para mover la foto, y pellizca o desplaza para hacer zoom. Con el teclado, las flechas la mueven y + y − hacen zoom.",
      "zoom": "Zoom",
      "apply": "Usar la foto",
      "unreadable": "Esta foto no se puede previsualizar aquí. Se subirá tal cual.",
      "menu": "Foto de perfil",
      "change": "Cambiar la foto",
      "zoom_out": "Alejar",
      "zoom_in": "Acercar",
      "rotate_left": "Girar a la izquierda",
      "rotate_right": "Girar a la derecha",
      "straighten": "Enderezar"
    },
    "lazy_frame": {
      "loading": "Cargando…",
      "error": "No se ha podido cargar.",
      "retry": "Reintentar",
      "open": "Abrir esta sección"
    },
    "infinite_scroll": {
      "more": "Cargar más",
      "loaded": {
        "one": "%{count} elemento más cargado",
        "other": "%{count} elementos más cargados"
      },
      "failed": "No se han podido cargar más elementos. Inténtalo de nuevo."
    },
    "hotkeys": {
      "title": "Atajos de teclado",
      "then": "y luego",
      "or": "o"
    },
    "table": {
      "select_all": "Seleccionar todas las filas",
      "select": "Seleccionar %{label}",
      "clear": "Quitar la selección",
      "matching": "Seleccionar las %{count}",
      "all_selected": "Las %{count} seleccionadas",
      "selected": {
        "one": "%{count} seleccionada",
        "other": "%{count} seleccionadas"
      }
    },
    "theme": {
      "label": "Tema",
      "system": "Sistema",
      "light": "Claro",
      "dark": "Oscuro",
      "dark_theme": "Tema oscuro"
    },
    "kbd": {
      "command": "Comando",
      "control": "Control",
      "option": "Opción",
      "shift": "Mayúsculas",
      "up": "Flecha arriba",
      "down": "Flecha abajo",
      "left": "Flecha izquierda",
      "right": "Flecha derecha"
    },
    "rating": {
      "star": {
        "one": "%{count} estrella",
        "other": "%{count} estrellas"
      },
      "clear": "Sin valoración",
      "value": "%{value} de %{max}"
    },
    "tag_input": {
      "remove": "Quitar %{tag}",
      "added": "Se ha añadido %{tag}",
      "removed": "Se ha quitado %{tag}",
      "duplicate": "%{tag} ya está en la lista",
      "full": "Puedes añadir %{count} como máximo"
    },
    "carousel": {
      "carousel": "carrusel",
      "slide": "diapositiva",
      "position": "%{index} de %{count}",
      "previous": "Diapositiva anterior",
      "next": "Diapositiva siguiente",
      "go_to": "Diapositiva %{index}",
      "counter": "%{index} / %{count}"
    }
  },
  "ja": {
    "skip_link": {
      "label": "メイン コンテンツにスキップ"
    },
    "spinner": {
      "label": "読み込み中…"
    },
    "dialog": {
      "cancel": "キャンセル",
      "close": "%{title}を閉じる"
    },
    "confirm": {
      "cancel": "キャンセル",
      "close": "閉じる",
      "accept": "OK",
      "phrase": "確認するには {phrase} と入力してください"
    },
    "menu": {
      "label": "操作"
    },
    "combobox": {
      "empty": "一致するものがありません",
      "error": "候補を読み込めませんでした。もう一度お試しください。",
      "remove": "%{label}を削除",
      "results": {
        "one": "候補%{count}件",
        "other": "候補%{count}件"
      }
    },
    "field": {
      "optional": "（任意）",
      "error_prefix": "エラー："
    },
    "error_summary": {
      "title": "入力内容に問題があります"
    },
    "unsaved": {
      "question": "このページを離れますか？",
      "description": "変更はまだ保存されていません。",
      "accept": "離れる",
      "discard": "変更を破棄しますか？",
      "discard_accept": "破棄する"
    },
    "select_trigger": {
      "name": "%{label}："
    },
    "sheet": {
      "expand": "広げる",
      "collapse": "縮める"
    },
    "snap_sheet": {
      "resize": "シートの高さを変える",
      "peek": "シートは最小の高さ",
      "half": "シートは半分の高さ",
      "full": "シートは全体の高さ"
    },
    "toast": {
      "dismiss": "閉じる",
      "undo": "取り消す",
      "undo_available": "取り消せます。"
    },
    "request": {
      "server": "サーバーでエラーが発生しました。",
      "network": "サーバーに接続できませんでした。",
      "offline": "オフラインです。再接続するまで変更は送信できません。",
      "reverted": "変更は保存されませんでした。",
      "throttled": "試行回数が多すぎます。少し待ってからもう一度お試しください。",
      "retry": "再試行",
      "timeout": "サーバーの応答に時間がかかりすぎています。",
      "unavailable": "サービスは一時停止中です。{time}後にもう一度お試しください。",
      "throttled_wait": "試行回数が多すぎます。{time}後にもう一度お試しください。",
      "session": "セッションの有効期限が切れました。ページを再読み込みして送信し直してください。入力した内容は失われるため、先にコピーしておいてください。",
      "session_draft": "セッションの有効期限が切れました。ページを再読み込みして送信し直してください。入力した内容は戻ります。",
      "too_large": "大きすぎて送信できません。",
      "ready": "もう一度お試しください。",
      "reload": "再読み込み"
    },
    "toc": {
      "label": "このページの内容"
    },
    "docs_shell": {
      "menu": "メニュー",
      "sidebar": "ドキュメントのサイドバー"
    },
    "pager": {
      "label": "ページ",
      "previous": "前へ",
      "next": "次へ"
    },
    "pagination": {
      "label": "ページ送り",
      "previous": "前へ",
      "next": "次へ",
      "page": "%{page}ページ",
      "status": "%{pages}ページ中%{page}ページ目"
    },
    "app_header": {
      "navigation": "メイン"
    },
    "dock": {
      "close": "%{label}を閉じる"
    },
    "breadcrumb": {
      "label": "パンくずリスト"
    },
    "button": {
      "waiting": "%{label}（あと%{seconds}秒）",
      "waiting_time": "%{label}（あと%{time}）",
      "available": "「%{label}」を押せるようになりました"
    },
    "copy_button": {
      "label": "コピー",
      "share": "共有",
      "copied": "コピー済み",
      "retry": "再試行",
      "error": "コピーできませんでした。テキストを選択して手動でコピーしてください。",
      "fallback": "コピーするテキスト"
    },
    "emoji_picker": {
      "results": "%{count}件の絵文字",
      "loading": "絵文字を読み込み中",
      "load_error": "絵文字を読み込めませんでした。",
      "retry": "再試行",
      "recently_used": "最近使った絵文字",
      "search_label": "絵文字を検索",
      "search_placeholder": "絵文字を検索",
      "no_results": "一致する絵文字がありません。",
      "search_results": "検索結果",
      "categories_nav": "絵文字のカテゴリ",
      "skin_tone": "肌の色",
      "skin_tones": {
        "default": "デフォルト",
        "light": "薄い",
        "medium_light": "やや薄い",
        "medium": "中間",
        "medium_dark": "やや濃い",
        "dark": "濃い"
      },
      "categories": {
        "smileys_emotion": "表情と感情",
        "people_body": "人と体",
        "animals_nature": "動物と自然",
        "food_drink": "食べ物と飲み物",
        "travel_places": "旅行と場所",
        "activities": "アクティビティ",
        "objects": "オブジェクト",
        "symbols": "記号",
        "flags": "旗"
      }
    },
    "search": {
      "recent": "最近の検索",
      "recent_results": "最近開いたもの",
      "forget": "消去",
      "trigger": "検索…",
      "clear": "検索をクリア",
      "cancel": "キャンセル",
      "empty": "結果なし",
      "error": "検索を利用できません。もう一度お試しください。",
      "results": {
        "one": "%{count}件",
        "other": "%{count}件"
      }
    },
    "stepper": {
      "done": "（完了）"
    },
    "form_steps": {
      "back": "戻る",
      "next": "次へ"
    },
    "reorder": {
      "handle": "%{item}を移動",
      "instructions": "スペースキーで項目を持ち上げ、矢印キーで移動し、スペースキーで置きます。Escキーで取り消します。",
      "picked": "%{item}を持ち上げました。%{count}件中%{position}番目です。",
      "moved": "%{item}を%{count}件中%{position}番目に移動しました。",
      "dropped": "%{item}を%{count}件中%{position}番目に置きました。",
      "cancelled": "移動を取り消しました。%{item}は%{count}件中%{position}番目に戻りました。"
    },
    "file_drop": {
      "uploading": "アップロード中",
      "too_large": "{name}は{max}を超えています。",
      "total_too_large": "{name}を加えると、ファイルの合計が{max}を超えます。",
      "wrong_type": "{name}はこの項目では使えないファイル形式です。",
      "remove": "{name}を削除"
    },
    "avatar_upload": {
      "choose": "写真を選択",
      "remove": "写真を削除",
      "crop": "写真を切り取る",
      "stage": "写真の位置",
      "hint": "ドラッグで写真を動かし、ピンチまたはスクロールで拡大・縮小します。キーボードでは矢印キーで動かし、+と−で拡大・縮小します。",
      "zoom": "ズーム",
      "apply": "写真を使用",
      "unreadable": "この写真はここでプレビューできません。そのままアップロードされます。",
      "menu": "プロフィール写真",
      "change": "写真を変更",
      "zoom_out": "縮小",
      "zoom_in": "拡大",
      "rotate_left": "左に回転",
      "rotate_right": "右に回転",
      "straighten": "傾きを補正"
    },
    "lazy_frame": {
      "loading": "読み込み中…",
      "error": "読み込めませんでした。",
      "retry": "再試行",
      "open": "この内容を開く"
    },
    "infinite_scroll": {
      "more": "さらに読み込む",
      "loaded": {
        "one": "%{count}件を追加で読み込みました",
        "other": "%{count}件を追加で読み込みました"
      },
      "failed": "続きを読み込めませんでした。もう一度お試しください。"
    },
    "hotkeys": {
      "title": "キーボードショートカット",
      "then": "続けて",
      "or": "または"
    },
    "table": {
      "select_all": "すべての行を選択",
      "select": "%{label}を選択",
      "clear": "選択を解除",
      "matching": "%{count}件すべてを選択",
      "all_selected": "%{count}件すべてを選択中",
      "selected": {
        "one": "%{count}件を選択中",
        "other": "%{count}件を選択中"
      }
    },
    "theme": {
      "label": "テーマ",
      "system": "システム",
      "light": "ライト",
      "dark": "ダーク",
      "dark_theme": "ダークテーマ"
    },
    "kbd": {
      "command": "コマンド",
      "control": "コントロール",
      "option": "オプション",
      "shift": "シフト",
      "up": "上矢印キー",
      "down": "下矢印キー",
      "left": "左矢印キー",
      "right": "右矢印キー"
    },
    "rating": {
      "star": {
        "one": "星%{count}つ",
        "other": "星%{count}つ"
      },
      "clear": "評価なし",
      "value": "%{max}点中%{value}点"
    },
    "tag_input": {
      "remove": "%{tag}を削除",
      "added": "%{tag}を追加しました",
      "removed": "%{tag}を削除しました",
      "duplicate": "%{tag}はすでに追加されています",
      "full": "追加できるのは%{count}個までです"
    },
    "carousel": {
      "carousel": "カルーセル",
      "slide": "スライド",
      "position": "%{count}枚中%{index}枚目",
      "previous": "前のスライド",
      "next": "次のスライド",
      "go_to": "スライド%{index}",
      "counter": "%{index} / %{count}"
    }
  }
}
