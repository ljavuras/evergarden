<%*
/**
 * Issue tracker
 * 
 * @version 3
 * @author Ljavuras <ljavuras.py@gmail.com>
 **/

const { Script } = await cJS();
const { Templater } = VPS.require("violet-templater");

tp = Templater.wrap(tp);

// Include common template
tR += await tp.include("[[system.common]]");

tp.addTags(["note/issue-tracker", "is/dynamic"]);
Script.template.setInfo(tp);
-%>