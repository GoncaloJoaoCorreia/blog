---
title: Markdown render test
date: 2026-12-12
standfirst: Renders every supported markdown element, including Obsidian callouts, highlights, math, footnotes and image embeds.
soundtrack: dead drop
draft: true
readingTime: 1
license: cc0
---

Intro paragraph with **bold**, *italic*, ***bold italic***, ~~strikethrough~~, `inline code`, an [inline link](https://example.org), and an autolink: https://example.org

# Heading 1

## Heading 2

### Heading 3

#### Heading 4

##### Heading 5

###### Heading 6

## Lists

- unordered item
  - nested item
  - another nested item
- second item

1. ordered item
2. second ordered item
   1. nested ordered

- [ ] an open task
- [x] a done task

## Quote

> A blockquote line.
> A second line.
>
> > A nested blockquote.

## Code

```js
const accent = '#C6F432'
console.log(accent)
```

```sh
whoami
uname -a
```

```
plain fenced block
```

Inline `code` again.

## Image

![a generated gradient image used as a demo](../assets/demo.png)

## Table

| Element | Renders as | Notes |
| --- | --- | --- |
| `**bold**` | bold | core |
| `~~strike~~` | ~~strike~~ | GFM |
| task list | checkbox | GFM |

## Rule

---

## Obsidian syntax

> [!note] Remember this
> Callouts render as a bordered panel with a mono title.

> [!warning] Careful
> Any type works; the type only sets the class.

==Highlighted text== renders as a mark.

Inline math $e^{i\pi} + 1 = 0$ and a block:

$$
\int_0^1 x^2 \, dx = \frac{1}{3}
$$

A sentence with a footnote.[^demo]

[^demo]: Footnotes collect into a section at the bottom of the article.

An Obsidian image embed: ![[demo.png|the demo embed]]

Final paragraph.
