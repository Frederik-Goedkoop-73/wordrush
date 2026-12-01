# Avatars

Avatar art is drawn as original SVG React components in `src/art/avatars.tsx`
(`AVATAR_ART`). To use bitmap art instead, put PNGs here and return
`<Image source={require(...)} />` from the registry entry. See
docs/ARCHITECTURE.md › "Add a new avatar".
