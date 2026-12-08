<template>
  <span
    class="voice-symbol"
    :data-tone="(age || '') + (gender || '')"
    role="img"
    :aria-label="[age, gender].filter(Boolean).join(' · ') || '年龄与性别未标注'"
  />
</template>

<script setup lang="ts">
  defineProps<{ age?: string; gender?: string }>()
</script>

<style scoped>
  .voice-symbol {
    --voice-colors: #e1e9ee, #c8cddd 55%, #b3b5ca;

    flex: none;
    width: 24px;
    height: 24px;
    background: linear-gradient(135deg, var(--voice-colors));
    border-radius: 50%;
    box-shadow: inset 0 0 0 1px rgb(44 44 80 / 5%);
  }

  .voice-symbol[data-tone='男'] {
    --voice-colors: #d4edfa, #96b9de;
  }

  .voice-symbol[data-tone='女'] {
    --voice-colors: #ffe1e9, #dfa5bd;
  }

  .voice-symbol[data-tone='儿童男'] {
    --voice-colors: #dbfa44, #59e8a2 48%, #12baca;
  }

  .voice-symbol[data-tone='青年男'] {
    --voice-colors: #38e1ff, #3884ff 53%, #7151ee;
  }

  .voice-symbol[data-tone='中年男'] {
    --voice-colors: #7bbecb, #477fa0 54%, #39557c;
  }

  .voice-symbol[data-tone='老年男'] {
    --voice-colors: #b5cbbf, #86a7a3 52%, #617e88;
  }

  .voice-symbol[data-tone='儿童女'] {
    --voice-colors: #ffdf43, #ff9b44 48%, #ff6384;
  }

  .voice-symbol[data-tone='青年女'] {
    --voice-colors: #ff899c, #fb4aa7 51%, #ac4de5;
  }

  .voice-symbol[data-tone='中年女'] {
    --voice-colors: #eba796, #d57486 50%, #a64f78;
  }

  .voice-symbol[data-tone='老年女'] {
    --voice-colors: #dabed7, #b496bc 52%, #8e7caa;
  }
</style>
