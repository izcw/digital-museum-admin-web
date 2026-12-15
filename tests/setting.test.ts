import assert from 'node:assert/strict'
import test from 'node:test'
import { getSettingDefaults, resetToDefaults, settingSerializer } from '../src/config/setting'

test('新用户和重置设置使用同一套浅色页面与深色菜单配置', () => {
  const defaults = getSettingDefaults()
  assert.deepEqual(defaults, {
    menuType: 'left',
    menuOpenWidth: 230,
    menuOpen: true,
    dualMenuShowText: false,
    systemThemeType: 'light',
    systemThemeMode: 'light',
    menuThemeType: 'dark',
    systemThemeColor: '#5D87FF',
    showMenuButton: true,
    showFastEnter: false,
    showRefreshButton: true,
    showCrumbs: true,
    showWorkTab: false,
    showLanguage: true,
    showNprogress: true,
    showFestivalText: false,
    watermarkVisible: false,
    autoClose: false,
    uniqueOpened: true,
    colorWeak: false,
    refresh: true,
    holidayFireworksLoaded: false,
    boxBorderMode: true,
    pageTransition: 'slide-left',
    tabStyle: 'tab-card',
    customRadius: '0.75',
    containerWidth: '100%',
    festivalDate: ''
  })
  const settings = { ...defaults, showWorkTab: true, menuThemeType: 'light', refresh: false }
  resetToDefaults(settings)
  assert.deepEqual(settings, defaults)
})

test('旧版默认缓存更新一次，后续手动选择的风格可正常保存', () => {
  const legacy = {
    ...getSettingDefaults(),
    systemThemeType: 'dark',
    systemThemeMode: 'auto',
    menuThemeType: 'design',
    showFastEnter: true,
    showWorkTab: true,
    showNprogress: false,
    showSettingGuide: true,
    refresh: false,
    tabStyle: 'tab-default'
  }
  const migrated = settingSerializer.deserialize(JSON.stringify(legacy))
  assert.deepEqual(migrated, getSettingDefaults())
  const custom = {
    ...migrated,
    systemThemeMode: 'auto',
    showWorkTab: true,
    tabStyle: 'tab-default'
  }
  assert.deepEqual(settingSerializer.deserialize(settingSerializer.serialize(custom)), custom)
})

test('旧用户手动指定的夜间模式、主色和自定义菜单宽度仍然有效', () => {
  const customized = {
    ...getSettingDefaults(),
    systemThemeType: 'dark',
    systemThemeMode: 'dark',
    systemThemeColor: '#B48DF3',
    menuOpenWidth: 260
  }
  assert.deepEqual(settingSerializer.deserialize(JSON.stringify(customized)), customized)
})
