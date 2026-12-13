// Written by bin/spec --generate from spec/ and config/locales: do not edit.
/** The attributes any element takes. */
export type GlobalAttribute = "accesskey" | "aria" | "autocapitalize" | "autocorrect" | "autofocus" | "class" | "contenteditable" | "data" | "dir" | "draggable" | "enterkeyhint" | "exportparts" | "hidden" | "id" | "inert" | "inputmode" | "is" | "itemid" | "itemprop" | "itemref" | "itemscope" | "itemtype" | "lang" | "nonce" | "onabort" | "onafterprint" | "onanimationcancel" | "onanimationend" | "onanimationiteration" | "onanimationstart" | "onauxclick" | "onbeforeinput" | "onbeforematch" | "onbeforeprint" | "onbeforetoggle" | "onbeforeunload" | "onblur" | "oncancel" | "oncanplay" | "oncanplaythrough" | "onchange" | "onclick" | "onclose" | "oncommand" | "oncontextlost" | "oncontextmenu" | "oncontextrestored" | "oncopy" | "oncuechange" | "oncut" | "ondblclick" | "ondrag" | "ondragend" | "ondragenter" | "ondragleave" | "ondragover" | "ondragstart" | "ondrop" | "ondurationchange" | "onemptied" | "onended" | "onerror" | "onfocus" | "onfocusin" | "onfocusout" | "onformdata" | "ongotpointercapture" | "onhashchange" | "oninput" | "oninvalid" | "onkeydown" | "onkeypress" | "onkeyup" | "onlanguagechange" | "onload" | "onloadeddata" | "onloadedmetadata" | "onloadstart" | "onlostpointercapture" | "onmessage" | "onmessageerror" | "onmousedown" | "onmouseenter" | "onmouseleave" | "onmousemove" | "onmouseout" | "onmouseover" | "onmouseup" | "onoffline" | "ononline" | "onpagehide" | "onpagereveal" | "onpageshow" | "onpageswap" | "onpaste" | "onpause" | "onplay" | "onplaying" | "onpointercancel" | "onpointerdown" | "onpointerenter" | "onpointerleave" | "onpointermove" | "onpointerout" | "onpointerover" | "onpointerup" | "onpopstate" | "onprogress" | "onratechange" | "onrejectionhandled" | "onreset" | "onresize" | "onscroll" | "onscrollend" | "onsecuritypolicyviolation" | "onseeked" | "onseeking" | "onselect" | "onselectionchange" | "onselectstart" | "onslotchange" | "onstalled" | "onstorage" | "onsubmit" | "onsuspend" | "ontimeupdate" | "ontoggle" | "ontouchcancel" | "ontouchend" | "ontouchmove" | "ontouchstart" | "ontransitioncancel" | "ontransitionend" | "ontransitionrun" | "ontransitionstart" | "onunhandledrejection" | "onunload" | "onvolumechange" | "onwaiting" | "onwheel" | "part" | "popover" | "role" | "slot" | "spellcheck" | "style" | "tabindex" | "title" | "translate" | "writingsuggestions"

/** The attributes of each element, beside the global ones. */
export type ElementAttribute = {
  "a": "download" | "href" | "hreflang" | "ping" | "referrerpolicy" | "rel" | "target" | "type"
  "aside": never
  "button": "command" | "commandfor" | "disabled" | "form" | "formaction" | "formenctype" | "formmethod" | "formnovalidate" | "formtarget" | "name" | "popovertarget" | "popovertargetaction" | "type" | "value"
  "details": "name" | "open"
  "dialog": "closedby" | "open"
  "div": never
  "dl": never
  "fieldset": "disabled" | "form" | "name"
  "footer": never
  "form": "accept-charset" | "action" | "autocomplete" | "enctype" | "method" | "name" | "novalidate" | "rel" | "target"
  "h1": never
  "h2": never
  "h3": never
  "h4": never
  "h5": never
  "h6": never
  "header": never
  "hr": never
  "img": "alt" | "crossorigin" | "decoding" | "fetchpriority" | "height" | "ismap" | "loading" | "referrerpolicy" | "sizes" | "src" | "srcset" | "usemap" | "width"
  "input": "accept" | "alt" | "autocomplete" | "checked" | "dirname" | "disabled" | "form" | "formaction" | "formenctype" | "formmethod" | "formnovalidate" | "formtarget" | "height" | "list" | "max" | "maxlength" | "min" | "minlength" | "multiple" | "name" | "pattern" | "placeholder" | "popovertarget" | "popovertargetaction" | "readonly" | "required" | "size" | "src" | "step" | "type" | "value" | "width"
  "kbd": never
  "label": "for"
  "li": "value"
  "main": never
  "meta": "charset" | "content" | "http-equiv" | "media" | "name"
  "meter": "high" | "low" | "max" | "min" | "optimum" | "value"
  "nav": never
  "ol": "reversed" | "start" | "type"
  "output": "for" | "form" | "name"
  "p": never
  "progress": "max" | "value"
  "script": "async" | "blocking" | "crossorigin" | "defer" | "fetchpriority" | "integrity" | "nomodule" | "referrerpolicy" | "src" | "type"
  "section": never
  "select": "autocomplete" | "disabled" | "form" | "multiple" | "name" | "required" | "size"
  "span": never
  "summary": never
  "svg": "fill" | "focusable" | "height" | "preserveaspectratio" | "stroke" | "viewbox" | "width" | "xmlns"
  "table": never
  "td": "colspan" | "headers" | "rowspan"
  "textarea": "autocomplete" | "cols" | "dirname" | "disabled" | "form" | "maxlength" | "minlength" | "name" | "placeholder" | "readonly" | "required" | "rows" | "wrap"
  "th": "abbr" | "colspan" | "headers" | "rowspan" | "scope"
  "time": "datetime"
  "turbo-frame": "autoscroll" | "busy" | "complete" | "disabled" | "loading" | "recurse" | "refresh" | "src" | "target"
  "ul": never
}

/** The options of the Rails helpers a component passes through to, such as button_to's. */
export type ViaOption = {
  "button_to": "authenticity_token" | "form_class" | "method" | "params"
  "form_with": "authenticity_token" | "format" | "index" | "local" | "model" | "multipart" | "namespace" | "scope" | "skip_default_ids" | "skip_enforcing_utf8" | "url"
}
