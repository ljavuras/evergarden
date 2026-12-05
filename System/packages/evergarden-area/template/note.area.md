<%*
/**
 * Area
 * 
 * @version 2
 */
const { Templater, Area, Script } = await cJS();

tp = Templater.wrap(tp);

tR += await tp.include("[[system.common]]");

Script.template.setInfo(tp);
tp.setFrontMatter({
    "area/super": "",
    "tags": ["is/dynamic", "note/area"],
});

tp.hooks.on_all_templates_executed(() => {
    Area.push(tp.config.target_file.path);
});
-%>
