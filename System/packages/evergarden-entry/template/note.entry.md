<%*
/**
 * Entry
 * 
 * @version 1
 * @author Ljavuras <ljavuras.py@gmail.com>
 */

const { Script } = await cJS();
const { Templater } = VPS.require("violet-templater");
const { Entry } = VPS.require("evergarden-entry")

tp = Templater.wrap(tp);

// Include common template
tR += await tp.include("[[system.common]]");

Script.template.setInfo(tp);
tp.addTags(Entry.api.tags);
-%>