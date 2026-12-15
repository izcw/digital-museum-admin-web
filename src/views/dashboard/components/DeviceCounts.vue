<template>
  <div v-if="data.types || data.tags || data.identities" class="metrics">
    <DashboardLink v-if="data.types" to="DeviceType">
      <small>{{ uiText('型号') }}</small
      ><strong>{{ format(data.types.total) }}</strong>
    </DashboardLink>
    <DashboardLink v-if="data.tags" to="DeviceGroup">
      <small>{{ uiText('标签') }}</small
      ><strong>{{ format(data.tags.total) }}</strong>
    </DashboardLink>
    <DashboardLink v-if="data.identities" to="DeviceIdentity">
      <small>{{ uiText('白名单') }}</small
      ><strong>{{ format(data.identities.total) }}</strong>
    </DashboardLink>
    <DashboardLink v-if="data.identities" to="DeviceIdentity">
      <small>{{ uiText('黑名单') }}</small
      ><strong>{{ format(data.identities.blocked) }}</strong>
    </DashboardLink>
  </div>
</template>

<script setup lang="ts">
  import { uiText } from '@/locales/labels'
  import type { DashboardData } from '@/api/dashboard'
  import DashboardLink from './DashboardLink.vue'
  import { format } from '../metrics'

  defineProps<{ data: DashboardData }>()
</script>
