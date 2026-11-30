# Zelda Notes Visual Direction

The original visual direction follows the BOTW and TOTK tablet map interfaces. The map is the main workspace, with profiles, filters, details, and collections organized around it. Each game's profile uses its corresponding theme while sharing layout and interaction patterns.

This document records the initial design proposal. Refer to the running application for the current interface.

## Reference Websites

| Reference                                                                                                                                                           | Main influence                                                                                 |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| [Nintendo BOTW website](https://www.nintendo.com/jp/zelda/botw/)                                                                                                    | Heading hierarchy, natural colors, paper textures, and ancient ornamentation                   |
| [Nintendo TOTK website](https://www.nintendo.com/jp/zelda/totk/)                                                                                                    | Teal and gold, circular patterns, section divisions, and material atmosphere                   |
| [BOTW Object Map](https://objmap.zeldamods.org/)                                                                                                                    | Game map markers, search, and detail organization                                              |
| [TOTK Object Map](https://objmap-totk.zeldamods.org/)                                                                                                               | Layers, map controls, point parameters, and chest contents                                     |
| [Zelda Dungeon BOTW](https://www.zeldadungeon.net/breath-of-the-wild-interactive-map/) / [TOTK](https://www.zeldadungeon.net/tears-of-the-kingdom-interactive-map/) | Collection categories, remaining-objective filters, and connections between the map and guides |

## Two Themes

The proposed BOTW theme uses the Sheikah Slate's dark blue surfaces, cyan highlights, pale beige text, and restrained ancient patterns. The TOTK theme uses the Purah Pad's dark panels, teal highlights, and gold and beige accents. Define adjustable color, border, letter-spacing, shadow, and motion variables before applying them to components.

Both themes share an information hierarchy. The original proposal provided icons or text for completed, incomplete, unknown, and manually recorded states. Selected points, keyboard focus, and hover have distinct feedback.

## Page Layout

- Desktop: the map occupies most of the screen; the left side manages profiles, search, and categories; point details open on the right as needed.
- Mobile: preserve the map viewport; use collapsible bottom drawers for filters, checklists, and details, with sufficiently large touch targets.
- Shrine details: show shrine and chest completion separately, with individual rewards and completion sources for interior chests.
- Import: show the file, recognized coverage, target profile, and progress changes in panels consistent with the map interface.
- First use, empty search results, unsupported versions, and damaged files have distinct, actionable empty states.

## Typography and Motion

The initial typography proposal prioritizes Chinese readability, with game-inspired letter spacing and serif headings. Record sources and licenses for fonts, icons, and decorative assets alongside their resources.

Use short panel transitions, selection outlines, and subtle highlights. Respect reduced-motion preferences, provide tap feedback on mobile, and keep essential actions available without hover.

## First Preview

Deliver a map workspace with switchable game themes, profile access, category filters, point details, shrine chest status, and mobile drawers. Label demonstration points explicitly. Verify real map imagery and imported progress separately when those features are connected.
