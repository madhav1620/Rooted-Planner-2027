<script lang="ts">
  import { db } from './db.svelte';
  import Landscape from './Landscape.svelte';
  let { size = 200, level = db.level.n }: { size?: number; level?: number } = $props();
</script>

<!-- Your own little world, kept under glass. -->
<div class="globe" style:width="{size}px" style:height="{size}px" role="img" aria-label="Your valley at level {level}"><Landscape {level} still={size < 100} /><i></i></div>

<style>
  .globe { position: relative; border-radius: 50%; overflow: hidden; flex: none; isolation: isolate; content-visibility: auto; /* rests while scrolled away */ box-shadow: 0 14px 34px #0004, 0 0 0 1px var(--edge); }
  i { position: absolute; inset: 0; border-radius: 50%; background: radial-gradient(circle at 30% 18%, #ffffffb3, #ffffff26 17%, #0000 32%), radial-gradient(circle at 72% 90%, #ffffff40, #0000 24%), radial-gradient(circle, #0000 60%, #ffffff4d 88%, #ffffff1a); box-shadow: inset 0 0 14px #ffffff80, inset 0 -10px 24px #0003; }
</style>
