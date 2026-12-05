<%*
/**
 * Daily periodic notes
 * 
 * Use this template by inserting it with Templater
 * 
 * @version 1
 * @author Ljavuras <ljavuras.py@gmail.com>
 */

const { Templater, Periodic, Script } = await cJS();

tp = Templater.wrap(tp);

// Include common template
tR += await tp.include("[[system.common]]");

// Add tags to frontmatter
tp.addTags([
    'note/periodic/daily',
    'is/personal'
]);

// Add template information
Script.template.setInfo(tp);

// Move note to daily log folder
await tp.file.move(`${Periodic.daily.path}/${tp.file.title}`);
-%>

# <% tp.file.title %>

## Task

## Event

## Activity
