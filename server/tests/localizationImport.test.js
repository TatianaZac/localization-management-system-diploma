const { test } = require('node:test')
const assert = require('node:assert/strict')
const { flattenLocalizationObject } = require('../src/utils/flattenLocalization')
const { buildLocalizationObject } = require('../src/utils/buildLocalizationObject')
const { parseLocalizationImport } = require('../src/utils/parseLocalizationImport')
const { getProjectId, getLocaleCode, isValidLocaleCode } = require('../src/utils/validation')

// Перетворюємо вкладений JSON на плоскі ключі й звіряємо їхні назви.
test('вкладений JSON розгортається у стабільні ключі', () => {
  assert.deepEqual(flattenLocalizationObject({ auth: { login: 'Sign in' }, title: 'Home' }), [
    { key: 'auth.login', value: 'Sign in' },
    { key: 'title', value: 'Home' }
  ])
})

// Передаємо непідтримувані значення та очікуємо помилку імпорту.
test('локалізаційний JSON відхиляє масиви, порожні та нестрокові значення', () => {
  for (const value of [null, [], 'text']) {
    assert.throws(() => flattenLocalizationObject(value), /JSON object/)
  }
  assert.throws(() => flattenLocalizationObject({ title: '   ' }), /cannot be empty/)
  assert.throws(() => flattenLocalizationObject({ count: 3 }), /must be a string or an object/)
})

// Перевіряємо, що самі ключі source і translation ще не роблять файл двомовним.
test('звичайні ключі source і translation не вмикають двомовний формат', () => {
  assert.deepEqual(parseLocalizationImport({ source: 'Source', translation: 'Translation' }), {
    sourceEntries: [
      { key: 'source', value: 'Source' },
      { key: 'translation', value: 'Translation' }
    ],
    importedTranslation: null
  })
})

// Зіставляємо оригінали й переклади за ключем після нормалізації кодів мов.
test('двомовний файл нормалізує локалі та зіставляє переклади за ключем', () => {
  const parsed = parseLocalizationImport({
    _localization: { sourceLocale: ' EN ', targetLocale: 'UK' },
    source: { auth: { login: 'Sign in', password: 'Password' } },
    translation: { auth: { login: 'Увійти', password: 'Пароль' } }
  })
  assert.equal(parsed.sourceLocaleCode, 'en')
  assert.equal(parsed.importedTranslation.localeCode, 'uk')
  assert.equal(parsed.importedTranslation.values.get('auth.password'), 'Пароль')
})

// Прибираємо або додаємо зайвий ключ і перевіряємо, що імпорт відхилено.
test('двомовний файл вимагає однаковий склад ключів', () => {
  assert.throws(
    () =>
      parseLocalizationImport({
        _localization: { sourceLocale: 'en', targetLocale: 'uk' },
        source: { save: 'Save' },
        translation: { cancel: 'Скасувати' }
      }),
    /однакові ключі/
  )
})

// Перевіряємо блок метаданих і вимогу, щоб мови оригіналу й перекладу відрізнялися.
test('метадані двомовного файлу перевіряють формат і різні локалі', () => {
  const bundle = {
    source: { save: 'Save' },
    translation: { save: 'Зберегти' }
  }
  assert.throws(() => parseLocalizationImport({ ...bundle, _localization: null }), /блок/)
  assert.throws(
    () =>
      parseLocalizationImport({
        ...bundle,
        _localization: { sourceLocale: 'english', targetLocale: 'uk' }
      }),
    /коректні/
  )
  assert.throws(
    () =>
      parseLocalizationImport({
        ...bundle,
        _localization: { sourceLocale: 'uk', targetLocale: 'UK' }
      }),
    /мають відрізнятися/
  )
})

// Збираємо вкладений JSON із плоских ключів і перевіряємо, що сторонні об’єкти не змінюються.
test('плоскі ключі відновлюються без забруднення прототипу', () => {
  const result = buildLocalizationObject([
    { key: 'auth.login', value: 'Увійти' },
    { key: '__proto__.polluted', value: 'ні' }
  ])
  assert.equal(Object.getPrototypeOf(result), null)
  assert.equal(result.auth.login, 'Увійти')
  assert.equal(result.__proto__.polluted, 'ні')
  assert.equal({}.polluted, undefined)
})

// Передаємо коректні й некоректні значення та звіряємо правила валідації.
test('ідентифікатори й коди локалей приймають лише підтримуваний формат', () => {
  assert.equal(getProjectId('42'), 42)
  assert.equal(getProjectId('0'), null)
  assert.equal(getProjectId('1.5'), null)
  assert.equal(getLocaleCode(' EN-GB '), 'en-gb')
  assert.equal(isValidLocaleCode('en-gb'), true)
  assert.equal(isValidLocaleCode('english'), false)
})
