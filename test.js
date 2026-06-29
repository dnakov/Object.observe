"use strict";

const assert = require('assert');

// Load the polyfill
require('./Object.observe.poly.js');

let testsPassed = 0;
let testsFailed = 0;

function test(name, fn) {
  return new Promise((resolve) => {
    try {
      const result = fn();
      if (result instanceof Promise) {
        result
          .then(() => {
            console.log(`✓ ${name}`);
            testsPassed++;
            resolve();
          })
          .catch((err) => {
            console.log(`✗ ${name}`);
            console.log(`  Error: ${err.message}`);
            testsFailed++;
            resolve();
          });
      } else {
        console.log(`✓ ${name}`);
        testsPassed++;
        resolve();
      }
    } catch (err) {
      console.log(`✗ ${name}`);
      console.log(`  Error: ${err.message}`);
      testsFailed++;
      resolve();
    }
  });
}

function waitForChanges(ms = 50) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function runTests() {
  console.log('Running Object.observe polyfill tests...\n');

  // Test 1: Object.observe exists
  await test('Object.observe should be defined', () => {
    assert.strictEqual(typeof Object.observe, 'function');
  });

  // Test 2: Object.unobserve exists
  await test('Object.unobserve should be defined', () => {
    assert.strictEqual(typeof Object.unobserve, 'function');
  });

  // Test 3: Object.getNotifier exists
  await test('Object.getNotifier should be defined', () => {
    assert.strictEqual(typeof Object.getNotifier, 'function');
  });

  // Test 4: Throws on non-object
  await test('Object.observe should throw TypeError for non-object', () => {
    assert.throws(() => {
      Object.observe('string', () => {});
    }, TypeError);
  });

  // Test 5: Throws on non-function callback
  await test('Object.observe should throw TypeError for non-function callback', () => {
    assert.throws(() => {
      Object.observe({}, 'not a function');
    }, TypeError);
  });

  // Test 6: Throws on frozen callback
  await test('Object.observe should throw TypeError for frozen callback', () => {
    const frozenFn = Object.freeze(function() {});
    assert.throws(() => {
      Object.observe({}, frozenFn);
    }, TypeError);
  });

  // Test 7: Throws on non-array accept list
  await test('Object.observe should throw TypeError for non-array accept list', () => {
    assert.throws(() => {
      Object.observe({}, () => {}, 'not an array');
    }, TypeError);
  });

  // Test 8: Detect property addition
  await test('should detect property addition', async () => {
    const obj = {};
    const changes = [];
    
    Object.observe(obj, (updates) => {
      changes.push(...updates);
    });
    
    obj.newProp = 'value';
    
    await waitForChanges();
    
    assert.strictEqual(changes.length, 1);
    assert.strictEqual(changes[0].type, 'add');
    assert.strictEqual(changes[0].name, 'newProp');
    assert.strictEqual(changes[0].object, obj);
  });

  // Test 9: Detect property update
  await test('should detect property update', async () => {
    const obj = { existing: 'old' };
    const changes = [];
    
    Object.observe(obj, (updates) => {
      changes.push(...updates);
    });
    
    obj.existing = 'new';
    
    await waitForChanges();
    
    assert.strictEqual(changes.length, 1);
    assert.strictEqual(changes[0].type, 'update');
    assert.strictEqual(changes[0].name, 'existing');
    assert.strictEqual(changes[0].oldValue, 'old');
  });

  // Test 10: Detect property deletion
  await test('should detect property deletion', async () => {
    const obj = { toDelete: 'value' };
    const changes = [];
    
    Object.observe(obj, (updates) => {
      changes.push(...updates);
    });
    
    delete obj.toDelete;
    Object.getNotifier(obj)._checkPropertyListing();
    
    await waitForChanges();
    
    const deleteChange = changes.find(c => c.type === 'delete');
    assert.ok(deleteChange, 'Should have a delete change');
    assert.strictEqual(deleteChange.name, 'toDelete');
    assert.strictEqual(deleteChange.oldValue, 'value');
  });

  // Test 11: Multiple observers
  await test('should support multiple observers on same object', async () => {
    const obj = {};
    const changes1 = [];
    const changes2 = [];
    
    Object.observe(obj, (updates) => {
      changes1.push(...updates);
    });
    
    Object.observe(obj, (updates) => {
      changes2.push(...updates);
    });
    
    obj.prop = 'value';
    
    await waitForChanges();
    
    assert.strictEqual(changes1.length, 1);
    assert.strictEqual(changes2.length, 1);
  });

  // Test 12: Accept list filtering
  await test('should filter changes by accept list', async () => {
    const obj = { existing: 'old' };
    const addChanges = [];
    const updateChanges = [];
    
    Object.observe(obj, (updates) => {
      addChanges.push(...updates);
    }, ['add']);
    
    Object.observe(obj, (updates) => {
      updateChanges.push(...updates);
    }, ['update']);
    
    obj.existing = 'new';
    obj.newProp = 'value';
    
    await waitForChanges();
    
    assert.strictEqual(addChanges.length, 1);
    assert.strictEqual(addChanges[0].type, 'add');
    
    assert.strictEqual(updateChanges.length, 1);
    assert.strictEqual(updateChanges[0].type, 'update');
  });

  // Test 13: Unobserve stops notifications
  await test('Object.unobserve should stop notifications', async () => {
    const obj = {};
    const changes = [];
    const callback = (updates) => {
      changes.push(...updates);
    };
    
    Object.observe(obj, callback);
    obj.first = 'value1';
    
    await waitForChanges();
    
    Object.unobserve(obj, callback);
    obj.second = 'value2';
    
    await waitForChanges();
    
    assert.strictEqual(changes.length, 1);
    assert.strictEqual(changes[0].name, 'first');
  });

  // Test 14: Array observation - push
  await test('should detect array element addition', async () => {
    const arr = [1, 2, 3];
    const changes = [];
    
    Object.observe(arr, (updates) => {
      changes.push(...updates);
    });
    
    arr.push(4);
    Object.getNotifier(arr)._checkPropertyListing();
    
    await waitForChanges();
    
    assert.ok(changes.length > 0, 'Should have detected changes');
  });

  // Test 15: Array observation - element update
  await test('should detect array element update', async () => {
    const arr = ['a', 'b', 'c'];
    const changes = [];
    
    Object.observe(arr, (updates) => {
      changes.push(...updates);
    });
    
    arr[1] = 'updated';
    Object.getNotifier(arr)._checkPropertyListing();
    
    await waitForChanges();
    
    const updateChange = changes.find(c => c.type === 'update' && c.name === '1');
    assert.ok(updateChange, 'Should have detected element update');
    assert.strictEqual(updateChange.oldValue, 'b');
  });

  // Test 16: Object.getNotifier returns notifier
  await test('Object.getNotifier should return a notifier object', () => {
    const obj = {};
    const notifier = Object.getNotifier(obj);
    
    assert.ok(notifier);
    assert.strictEqual(typeof notifier.notify, 'function');
    assert.strictEqual(typeof notifier._checkPropertyListing, 'function');
  });

  // Test 17: Same notifier for same object
  await test('Object.getNotifier should return same notifier for same object', () => {
    const obj = {};
    const notifier1 = Object.getNotifier(obj);
    const notifier2 = Object.getNotifier(obj);
    
    assert.strictEqual(notifier1, notifier2);
  });

  // Test 18: Custom notification via notify()
  await test('Notifier.notify should queue custom change records', async () => {
    const obj = {};
    const changes = [];
    
    Object.observe(obj, (updates) => {
      changes.push(...updates);
    }, ['custom']);
    
    Object.getNotifier(obj).notify({
      type: 'custom',
      name: 'customProp',
      customData: 'test'
    });
    
    await waitForChanges();
    
    assert.strictEqual(changes.length, 1);
    assert.strictEqual(changes[0].type, 'custom');
    assert.strictEqual(changes[0].name, 'customProp');
    assert.strictEqual(changes[0].object, obj);
  });

  // Test 19: Notify throws on invalid changeRecord
  await test('Notifier.notify should throw on invalid changeRecord', () => {
    const obj = {};
    const notifier = Object.getNotifier(obj);
    
    assert.throws(() => {
      notifier.notify('not an object');
    }, TypeError);
    
    assert.throws(() => {
      notifier.notify({ type: 123 });
    }, TypeError);
  });

  // Test 20: Multiple rapid changes are batched
  await test('should batch multiple rapid changes', async () => {
    const obj = {};
    let callCount = 0;
    
    Object.observe(obj, (updates) => {
      callCount++;
    });
    
    obj.a = 1;
    obj.b = 2;
    obj.c = 3;
    
    await waitForChanges();
    
    assert.strictEqual(callCount, 1, 'Callback should be called once with batched changes');
  });

  // Test 21: No callback for same value assignment
  await test('should not trigger update for same value', async () => {
    const obj = { prop: 'value' };
    const changes = [];
    
    Object.observe(obj, (updates) => {
      changes.push(...updates);
    });
    
    obj.prop = 'value';
    
    await waitForChanges();
    
    assert.strictEqual(changes.length, 0, 'No change should be detected for same value');
  });

  // Test 22: Observe nested objects independently
  await test('should observe nested objects independently', async () => {
    const parent = { child: { nested: 'value' } };
    const parentChanges = [];
    const childChanges = [];
    
    Object.observe(parent, (updates) => {
      parentChanges.push(...updates);
    });
    
    Object.observe(parent.child, (updates) => {
      childChanges.push(...updates);
    });
    
    parent.child.nested = 'updated';
    
    await waitForChanges();
    
    assert.strictEqual(parentChanges.length, 0, 'Parent should not see nested changes');
    assert.strictEqual(childChanges.length, 1, 'Child should see its own changes');
  });

  // Print summary
  console.log('\n' + '='.repeat(50));
  console.log(`Tests completed: ${testsPassed + testsFailed}`);
  console.log(`Passed: ${testsPassed}`);
  console.log(`Failed: ${testsFailed}`);
  console.log('='.repeat(50));

  process.exit(testsFailed > 0 ? 1 : 0);
}

runTests();
