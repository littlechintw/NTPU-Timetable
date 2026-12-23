// localStorage 的安全包裝：瀏覽器封鎖儲存空間（無痕模式的部分情況、被嵌入其他網頁時）會直接丟出例外，
// 這時網站仍要能正常使用，只是不會記住資料

export const storageGet = (key) => {
  try {
    return window.localStorage.getItem(key)
  } catch {
    return null
  }
}

export const storageSet = (key, value) => {
  try {
    window.localStorage.setItem(key, value)
    return true
  } catch {
    return false
  }
}
