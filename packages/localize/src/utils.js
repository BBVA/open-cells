/*
 * Copyright 2024 Bilbao Vizcaya Argentaria, S.A.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

export const assignMerge = function (destination, source) {
  const result = Object.assign(Object.create(null), destination || {});
  /* istanbul ignore else */
  if (source) {
    Object.keys(source).forEach(prop => {
      if (prop === '__proto__' || prop === 'constructor' || prop === 'prototype') {
        return;
      }
      const currentTarget = Object.prototype.hasOwnProperty.call(result, prop) && result[prop];
      const target =
        currentTarget && typeof currentTarget === 'object'
          ? Object.assign(Object.create(null), currentTarget)
          : Object.create(null);
      Object.keys(source[prop] || {}).forEach(key => {
        if (key === '__proto__' || key === 'constructor' || key === 'prototype') {
          return;
        }
        target[key] = source[prop][key];
      });
      result[prop] = target;
    });
  }
  return result;
};
