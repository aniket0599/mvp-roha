# huco design direction: Invite

Chosen by the founder on 23 Nov 2026. Every new screen, page or UI follows this. Reference screens: the "Invite" artboards on the huco web app design canvas.

## The feeling

Playful, upmarket, a little exclusive, with taste and personality, like a good party invite (inspired by Partiful). huco should feel like something you're lucky to be invited to, not a form you fill in.

## Five rules

1. **Show, don't explain.** At most one short sentence per screen. Numbers and names are big; words are small. If a line explains how the app works, cut it.
2. **Events are posters.** Every event is a full-width poster: photo or colour, the title set huge in condensed type on the image, stickers for price and status.
3. **Standing is stamps.** Show-ups are passport stamps: round, slightly rotated, overlapping. The show-up count is the biggest number on the profile.
4. **One loud thing per screen.** A poster, a giant number, or a stamp. Everything around it stays quiet.
5. **People first.** Faces and real photos from past events wherever possible; colour blocks only as placeholders.

## Tokens

| Token | Value | Use |
|---|---|---|
| Night | #160F2B | Main background, primary buttons on light posters |
| Night raised | #2A2147 | Raised surfaces on Night |
| Moon | #F6F1FF | Text on Night, floating nav, light buttons |
| Moon muted | #CFC4F2 | Secondary text on Night |
| Lilac | #C9B6FA | Poster colour |
| Mint | #B9F2C6 | Poster colour, stamps, success |
| Sun | #FBE47A | Stickers, price, the show-up number, your avatar |
| Ink on Sun | #2B2200 | Text on Sun |
| Deep lilac | #3B2A86 | Text on Moon and Lilac |
| Edge | #7467A8 | Edges of fields and unselected chips on Night (3.6:1; added in sprint 07) |

- **Type:** Bricolage Grotesque, condensed (`font-stretch: 75%`, weight 800) for titles, posters and big numbers, 44–150px, line-height 0.8–0.9. Figtree for everything else, 15–18px, weights 500–700.
- **Shapes:** posters 28px radius; buttons and nav fully rounded pills; stickers are circles or pills rotated 6–14°; stamps are 120px circles with a 3px border.
- **Navigation:** a floating Moon pill at the bottom with three tabs (Events, People, You; People replaces Waves in sprint 08); the active tab is a Night pill.
- **Photos:** a soft dark scrim at the bottom of a poster so white type reads. No other gradients.
- **Motion:** one moment per screen at most, answering an action (a stamp landing at check-in, a wave turning mutual). Respect reduced motion.

## Never

- Paragraphs, helper text under every heading, or labels above content.
- Identical rounded cards with grey shadows.
- All-caps labels, middle-dot meta strings, arrows appended to buttons.
- Gradient washes as decoration.
- Text below 4.5:1 contrast; tap targets under 44px; meaning carried by colour alone.

## Host web app

Same Night background and type, laid out for a laptop. The host's event is always previewed as its poster, so hosts see exactly what guests will see.

## Skills

Use `frontend-design` for direction and `apple-design` to review accessibility and layout. Where either suggests something these rules forbid, these rules win, except on accessibility.
