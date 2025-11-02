
## 💥 The Core Problem

The warning:

```
The result of getSnapshot should be cached to avoid an infinite loop
```

and the error:

```
Maximum update depth exceeded
```

come from **React’s concurrent rendering system (useSyncExternalStore)** — the hook that libraries like **Zustand**, **Dexie liveQuery**, or **React Redux** use to subscribe to external state.

This happens when your app keeps **forcing React to re-render** every frame because the “snapshot” value of your external store *is different on every render* — even if the underlying data hasn’t changed.

---

## 🧩 Common Causes in Your Context

You’re using:

* Zustand (`useZustandDb`)
* Dexie liveQuery subscriptions (`subscribeToTeachersLocal`)
* Supabase updates (`functions.invoke`)
* Memoization with `.filter()` and `.map()` in every render

The infinite loop almost always comes from one of these **three** root causes:

---

### 1. ❌ Re-subscribing to liveQuery every render

Example:

```js
useEffect(() => {
  const sub = subscribeToTeachersLocal(); // creates new Dexie liveQuery each render
  return () => sub.unsubscribe();
}, [subscribeToTeachersLocal]);
```

If `subscribeToTeachersLocal` is re-created on each render (as most Zustand store methods are), this line will cause React to:

* subscribe → update state → re-render → re-subscribe → update again → 🔁 infinite loop.

✅ **Fix**

```js
useEffect(() => {
  const sub = subscribeToTeachersLocal?.();
  return () => sub?.unsubscribe?.();
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, []); // run once
```

---

### 2. ❌ Returning new object/array references in store selectors

If your Zustand selector looks like this:

```js
useZustandDb(state => ({
  teachers_local: state.teachers_local,
  subscribeToTeachersLocal: state.subscribeToTeachersLocal,
}));
```

then **each render returns a new object**, even if values are identical — so React thinks the store changed again, triggering another render.

✅ **Fix**
Use shallow comparison or individual property selection:

```js
import { shallow } from 'zustand/shallow';

const teachers_local = useZustandDb(state => state.teachers_local);
const subscribeToTeachersLocal = useZustandDb(state => state.subscribeToTeachersLocal);
```

or:

```js
const data = useZustandDb(
  state => [state.teachers_local, state.teachers_localLoading, state.subscribeToTeachersLocal],
  shallow
);
```

---

### 3. ❌ `useMemo` or `useEffect` depends on non-stable arrays/objects

If you do something like:

```js
const filtered = useMemo(() => allTeachers.filter(...), [allTeachers]);
```

and `allTeachers` is a *new array instance* every render (from Zustand or Dexie liveQuery), then the memo will re-run every render, possibly triggering re-renders or cascading updates.

✅ **Fix**

* Ensure the store provides **stable array references** (e.g., Dexie liveQuery output must not mutate).
* Or debounce/memoize the filtering logic to prevent deep recalculations:

  ```js
  const teachers = useZustandDb(state => state.teachers_local ?? []);
  const stableTeachers = useMemo(() => teachers, [teachers.map(t => t.id).join(',')]);
  ```

---

## 🔍 How to Diagnose Where It’s Coming From

1. **Check which component is re-rendering infinitely.**

   * In React DevTools, look at the “Render count” of each component.
   * The one that increases rapidly is your culprit.

2. **Temporarily comment out your Dexie subscription useEffect.**

   * If the loop stops → that’s your cause (double subscription).

3. **Replace multi-field selector with individual ones.**

   * If the loop stops → your Zustand selector was returning new objects each render.

4. **Add console.log("RENDER", componentName)** in each major tab (StudentTab, TeacherTab, ApprovalTab).

   * You’ll see which one renders hundreds of times per second.

---

## ✅ Summary You Can Give to Your Teammate (Claude)

> **Summary of the Infinite Loop Root Cause**
>
> * The infinite render loop is caused by repeated re-subscriptions to our Dexie/Zustand store.
> * Our selector returns a new object reference every render, and React treats that as a store update.
> * The `useEffect` subscribing to Dexie liveQuery also runs repeatedly because it depends on a non-memoized function (`subscribeToTeachersLocal`).
> * React’s useSyncExternalStore detects this as a changing snapshot and triggers “getSnapshot should be cached” + “maximum update depth exceeded.”
>
> **Fixes Required**
>
> 1. Change all `useZustandDb(state => ({ ... }))` selectors to use shallow equality or individual selectors.
> 2. Change all Dexie subscription `useEffect`s to run only once:
>
>    ```js
>    useEffect(() => {
>      const sub = subscribeToTeachersLocal?.();
>      return () => sub?.unsubscribe?.();
>    }, []); // No dependencies
>    ```
> 3. Ensure `liveQuery` results are stable arrays (Dexie `.toArray()` sometimes re-creates arrays each update).
> 4. Avoid computed state (like filtered arrays) directly inside Zustand — compute them with `useMemo` safely.

---