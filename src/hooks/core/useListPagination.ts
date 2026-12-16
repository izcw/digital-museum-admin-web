import { computed, ref, watch, type Ref } from 'vue'

/** 与 useTable 的服务端分页一致，切换每页条数时返回第一页。 */
export function usePageState() {
  const page = ref(1)
  const pageSize = ref(20)
  watch(
    pageSize,
    () => {
      page.value = 1
    },
    { flush: 'sync' }
  )
  return { page, pageSize }
}

/** 本地筛选后再分页。实时更新时保留当前页，最后一页清空时回退。 */
export function useListPagination<T>(source: Readonly<Ref<readonly T[]>>) {
  const { page, pageSize } = usePageState()
  watch(
    () => source.value.length,
    (count) => {
      const last = Math.max(1, Math.ceil(count / pageSize.value))
      if (page.value > last) page.value = last
    }
  )
  const pagedRows = computed(() => {
    const start = (page.value - 1) * pageSize.value
    return source.value.slice(start, start + pageSize.value)
  })
  return { page, pageSize, pagedRows }
}
