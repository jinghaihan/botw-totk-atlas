<script setup lang="ts">
import type { ProgressRow } from '@/domain/exploration'
import type { GameId } from '@/domain/game'
import { DialogClose, DialogContent, DialogDescription, DialogPortal, DialogRoot, DialogTitle } from 'reka-ui'
import { coordinateLabel } from '@/domain/coordinates'
import { categoryLabel, pointCategoryLabel, statusLabels } from '@/games/catalog'
import { categoryIcon } from '@/games/category-icons'
import { pointGuideUrl } from '@/games/guide'
import { tr as t } from '@/modules/i18n'

const props = defineProps<{ game: GameId, row?: ProgressRow, profileId?: string, children: ProgressRow[], showCompletion: boolean, returnToList?: boolean, busy?: boolean }>()
const emit = defineEmits<{ toggleComplete: [row: ProgressRow], back: [] }>()
const open = defineModel<boolean>('open', { required: true })
const category = computed(() => props.row ? pointCategoryLabel(props.game, props.row.point) : '')
const region = computed(() => props.row?.point.regionLabel ?? props.row?.point.region ?? t('game.hyrule'))
const guideUrl = computed(() => pointGuideUrl(props.row?.point.guide))
</script>

<template>
  <DialogRoot v-model:open="open" :modal="false">
    <DialogPortal>
      <DialogContent v-if="row" class="point-detail" @interact-outside="$event.preventDefault()">
        <div class="detail-header">
          <DialogTitle>{{ row.point.name }}</DialogTitle>
          <span v-if="profileId" class="detail-status" :data-status="row.status">{{ t(statusLabels[row.status]) }}</span>
          <DialogClose class="dialog-close icon-button" :aria-label="t('point.close')">
            <span class="i-lucide:x" aria-hidden="true" />
          </DialogClose>
        </div>
        <DialogDescription class="detail-meta">
          <span><template v-if="row.point.name !== category">{{ category }} · </template>{{ region }}</span>
          <span v-if="row.point.at" class="detail-coordinates" translate="no">
            <span class="i-lucide:crosshair" aria-hidden="true" />{{ coordinateLabel(row.point.at) }}
          </span>
        </DialogDescription>
        <p v-if="row.point.detail && row.point.detail !== category && row.point.detail !== categoryLabel(game, row.point.category) && row.point.detail !== region" class="detail-copy">
          {{ row.point.detail }}
        </p>
        <dl v-if="row.point.equipmentLabel" class="detail-equipment">
          <div><dt>{{ t('equipment.weapon-type') }}</dt><dd>{{ row.point.equipmentLabel.weapon }}</dd></div>
          <div><dt>{{ t('equipment.arrows') }}</dt><dd>{{ row.point.equipmentLabel.arrow }}</dd></div>
        </dl>
        <div v-if="row.chests?.complete !== undefined" class="shrine-chest-summary">
          <span :class="categoryIcon(game, 'chest')" aria-hidden="true" /><div><strong>{{ t('point.shrine-chests') }}</strong><span>{{ row.chests.complete ? t('status.chests-all-opened') : t('status.chests-not-all-opened') }}</span></div><b v-if="row.chests.total !== null">{{ row.chests.opened }} / {{ row.chests.total }}</b>
        </div>
        <div v-if="children.length" class="child-list">
          <div v-for="child in children" :key="child.point.id" class="shrine-chest-row" :class="{ complete: child.status === 'complete' }">
            <span>{{ child.point.name }}</span>
            <button type="button" class="icon-button" :disabled="busy" :aria-label="`${t(child.status === 'complete' ? 'point.mark-incomplete' : 'point.mark-complete')} · ${child.point.name}`" :title="t(child.status === 'complete' ? 'point.mark-incomplete' : 'point.mark-complete')" @click="emit('toggleComplete', child)">
              <span :class="child.status === 'complete' ? 'i-lucide:undo-2' : 'i-lucide:check'" aria-hidden="true" />
            </button>
          </div>
        </div>
        <div v-if="guideUrl || returnToList || showCompletion" class="detail-main-actions">
          <button v-if="returnToList" class="detail-back" @click="emit('back')">
            <span class="i-lucide:arrow-left" aria-hidden="true" />{{ t('mobile.back-to-list') }}
          </button>
          <a v-if="guideUrl" :href="guideUrl" target="_blank" rel="noopener noreferrer" class="detail-guide">
            {{ t('point.guide') }}<span class="i-lucide:external-link" aria-hidden="true" />
          </a>
          <button v-if="showCompletion" class="button primary" :disabled="busy" @click="emit('toggleComplete', row)">
            <span class="detail-action-icon" :class="row.status === 'complete' ? 'i-lucide:rotate-ccw' : 'i-lucide:check'" aria-hidden="true" />
            <span class="detail-action-label">{{ row.status === 'complete' ? t('point.mark-incomplete') : t('point.mark-complete') }}</span>
          </button>
        </div>
      </DialogContent>
    </DialogPortal>
  </DialogRoot>
</template>
