<?php

/**
 * Ground truth for data_get() and data_has() reading a key path.
 */

declare(strict_types=1);

require __DIR__ . '/../bootstrap.php';

probe('get-nested-wildcard', 'data_get([\'items\' => [[\'tags\' => [[\'id\' => 1], [\'id\' => 2]]], [\'tags\' => [[\'id\' => 3]]]]], \'items.*.tags.*.id\')', fn () => data_get(['items' => [['tags' => [['id' => 1], ['id' => 2]]], ['tags' => [['id' => 3]]]]], 'items.*.tags.*.id'));
probe('get-nested-wildcard-last', 'data_get([\'items\' => [[\'tags\' => [[\'id\' => 1], [\'id\' => 2]]], [\'tags\' => [[\'id\' => 3]]]]], \'items.*.tags.*\')', fn () => data_get(['items' => [['tags' => [['id' => 1], ['id' => 2]]], ['tags' => [['id' => 3]]]]], 'items.*.tags.*'));
probe('get-wildcard-wildcard', 'data_get([[1, 2], [3]], \'*.*\')', fn () => data_get([[1, 2], [3]], '*.*'));
probe('get-three-wildcards', 'data_get([[[1, 2], [3]], [[4]]], \'*.*.*\')', fn () => data_get([[[1, 2], [3]], [[4]]], '*.*.*'));
probe('get-nested-wildcard-missing-branch', 'data_get([\'items\' => [[\'tags\' => [\'a\']], [\'tags\' => null], []]], \'items.*.tags.*\')', fn () => data_get(['items' => [['tags' => ['a']], ['tags' => null], []]], 'items.*.tags.*'));
probe('get-nested-wildcard-collections', 'data_get(collect([collect([\'tags\' => collect([1, 2])]), collect([\'tags\' => collect([3])])]), \'*.tags.*\')', fn () => data_get(collect([collect(['tags' => collect([1, 2])]), collect(['tags' => collect([3])])]), '*.tags.*'));
probe('get-nested-wildcard-list-leaves', 'data_get([[\'a\' => [[1], [2]]], [\'a\' => [[3]]]], \'*.a.*\')', fn () => data_get([['a' => [[1], [2]]], ['a' => [[3]]]], '*.a.*'));
probe('get-wildcard-list-leaves', 'data_get([[\'a\' => [1, 2]], [\'a\' => [3]]], \'*.a\')', fn () => data_get([['a' => [1, 2]], ['a' => [3]]], '*.a'));
probe('get-wildcard-empty', 'data_get([], \'*\')', fn () => data_get([], '*'));
probe('get-nested-wildcard-empty', 'data_get([], \'*.a.*\')', fn () => data_get([], '*.a.*'));

probe('get-wildcard-keyed', 'data_get([\'x\' => 1, \'y\' => 2], \'*\', \'none\')', fn () => data_get(['x' => 1, 'y' => 2], '*', 'none'));
probe('get-wildcard-collection', 'data_get(collect([\'x\' => 1, \'y\' => 2]), \'*\', \'none\')', fn () => data_get(collect(['x' => 1, 'y' => 2]), '*', 'none'));
probe('get-wildcard-unordered-collection', 'data_get(collect([2 => \'c\', 0 => \'a\']), \'*\')', fn () => data_get(collect([2 => 'c', 0 => 'a']), '*'));
probe('get-wildcard-iterator', 'data_get(new Gh203Items([\'x\' => 1, \'y\' => 2]), \'*\', \'none\')', fn () => data_get(new Gh203Items(['x' => 1, 'y' => 2]), '*', 'none'));
probe('get-wildcard-generator', 'data_get(traversable(), \'*\', \'none\')', fn () => data_get(traversable(), '*', 'none'));
probe('get-wildcard-object', 'data_get(new Gh203Item(1, 2), \'*\', \'none\')', fn () => data_get(new Gh203Item(1, 2), '*', 'none'));
probe('get-wildcard-arrayable', 'data_get(new Gh203Arrayable, \'*\', \'none\')', fn () => data_get(new Gh203Arrayable, '*', 'none'));
probe('get-wildcard-array-access', 'data_get(new C32D_Access([\'x\' => 1]), \'*\', \'none\')', fn () => data_get(new C32D_Access(['x' => 1]), '*', 'none'));
probe('get-wildcard-string', 'data_get(\'ab\', \'*\', \'none\')', fn () => data_get('ab', '*', 'none'));
probe('get-wildcard-null', 'data_get(null, \'*\', \'none\')', fn () => data_get(null, '*', 'none'));

probe('get-first-list', 'data_get([\'a\', \'b\', \'c\'], \'{first}\')', fn () => data_get(['a', 'b', 'c'], '{first}'));
probe('get-last-list', 'data_get([\'a\', \'b\', \'c\'], \'{last}\')', fn () => data_get(['a', 'b', 'c'], '{last}'));
probe('get-first-keyed', 'data_get([\'x\' => 1, \'y\' => 2], \'{first}\')', fn () => data_get(['x' => 1, 'y' => 2], '{first}'));
probe('get-last-keyed', 'data_get([\'x\' => 1, \'y\' => 2], \'{last}\')', fn () => data_get(['x' => 1, 'y' => 2], '{last}'));
probe('get-first-unordered-keys', 'data_get([2 => \'c\', 0 => \'a\'], \'{first}\')', fn () => data_get([2 => 'c', 0 => 'a'], '{first}'));
probe('get-last-unordered-keys', 'data_get([2 => \'c\', 0 => \'a\'], \'{last}\')', fn () => data_get([2 => 'c', 0 => 'a'], '{last}'));
probe('get-first-unordered-collection', 'data_get(collect([2 => \'c\', 0 => \'a\']), \'{first}\')', fn () => data_get(collect([2 => 'c', 0 => 'a']), '{first}'));
probe('get-first-collection', 'data_get(collect([\'x\' => 1, \'y\' => 2]), \'{first}\')', fn () => data_get(collect(['x' => 1, 'y' => 2]), '{first}'));
probe('get-last-collection', 'data_get(collect([\'x\' => 1, \'y\' => 2]), \'{last}\')', fn () => data_get(collect(['x' => 1, 'y' => 2]), '{last}'));
probe('get-first-object', 'data_get(new Gh203Item(1, 2), \'{first}\')', fn () => data_get(new Gh203Item(1, 2), '{first}'));
probe('get-last-object', 'data_get(new Gh203Item(1, 2), \'{last}\')', fn () => data_get(new Gh203Item(1, 2), '{last}'));
probe('get-first-behind-wildcard', 'data_get([[1, 2], [3, 4]], \'*.{first}\')', fn () => data_get([[1, 2], [3, 4]], '*.{first}'));
probe('get-wildcard-behind-first', 'data_get([[1, 2], [3, 4]], \'{first}.*\')', fn () => data_get([[1, 2], [3, 4]], '{first}.*'));
probe('get-first-empty', 'data_get([], \'{first}\', \'none\')', fn () => data_get([], '{first}', 'none'));
probe('get-first-missing', 'data_get([\'a\' => 1], \'b.{first}\', \'none\')', fn () => data_get(['a' => 1], 'b.{first}', 'none'));
probe('get-first-real-key', 'data_get([\'x\' => \'other\', \'{first}\' => \'real\'], \'{first}\')', fn () => data_get(['x' => 'other', '{first}' => 'real'], '{first}'));

probe('get-first-string', 'data_get([\'v\' => \'abc\'], \'v.{first}\', \'none\')', fn () => data_get(['v' => 'abc'], 'v.{first}', 'none'));
probe('get-first-number', 'data_get([\'v\' => 5], \'v.{first}\', \'none\')', fn () => data_get(['v' => 5], 'v.{first}', 'none'));
probe('get-first-boolean', 'data_get([\'v\' => true], \'v.{first}\', \'none\')', fn () => data_get(['v' => true], 'v.{first}', 'none'));
probe('get-first-null', 'data_get([\'v\' => null], \'v.{first}\', \'none\')', fn () => data_get(['v' => null], 'v.{first}', 'none'));
probe('get-last-string', 'data_get([\'v\' => \'abc\'], \'v.{last}\', \'none\')', fn () => data_get(['v' => 'abc'], 'v.{last}', 'none'));
probe('get-last-number', 'data_get([\'v\' => 5], \'v.{last}\', \'none\')', fn () => data_get(['v' => 5], 'v.{last}', 'none'));
probe('get-last-boolean', 'data_get([\'v\' => true], \'v.{last}\', \'none\')', fn () => data_get(['v' => true], 'v.{last}', 'none'));
probe('get-last-null', 'data_get([\'v\' => null], \'v.{last}\', \'none\')', fn () => data_get(['v' => null], 'v.{last}', 'none'));
probe('get-first-null-in-collection', 'data_get(collect([\'v\' => null]), \'v.{first}\', \'none\')', fn () => data_get(collect(['v' => null]), 'v.{first}', 'none'));
probe('get-first-null-in-access', 'data_get(new C32D_SelectAccess([\'v\' => null]), \'v.{first}\', \'none\')', fn () => data_get(new C32D_SelectAccess(['v' => null]), 'v.{first}', 'none'));
probe('get-first-null-property', 'data_get(new C32D_Point, \'p.{first}\', \'none\')', fn () => data_get(new C32D_Point, 'p.{first}', 'none'));
probe('get-last-null-property', 'data_get(new C32D_Point, \'p.{last}\', \'none\')', fn () => data_get(new C32D_Point, 'p.{last}', 'none'));
probe('get-first-closure', 'data_get([\'v\' => fn () => 1], \'v.{first}\', \'none\')', fn () => data_get(['v' => fn () => 1], 'v.{first}', 'none'));

probe('get-escaped-wildcard', 'data_get([\'*\' => 1, \'b\' => 2], \'\\*\')', fn () => data_get(['*' => 1, 'b' => 2], '\*'));
probe('get-escaped-wildcard-nested', 'data_get([\'a\' => [\'*\' => [\'b\' => 1]]], \'a.\\*.b\')', fn () => data_get(['a' => ['*' => ['b' => 1]]], 'a.\*.b'));
probe('get-escaped-first', 'data_get([\'x\' => \'other\', \'{first}\' => \'real\'], \'\\{first}\')', fn () => data_get(['x' => 'other', '{first}' => 'real'], '\{first}'));
probe('get-escaped-last', 'data_get([\'{last}\' => \'real\', \'x\' => \'other\'], \'\\{last}\')', fn () => data_get(['{last}' => 'real', 'x' => 'other'], '\{last}'));
probe('get-key-spelled-escaped-wildcard', 'data_get([\'\\*\' => \'spelled\', \'*\' => \'star\'], \'\\*\')', fn () => data_get(['\*' => 'spelled', '*' => 'star'], '\*'));

probe('get-null-path', 'data_get([\'a\' => 1], null)', fn () => data_get(['a' => 1], null));
probe('get-null-segment', 'data_get([\'a\' => 1], [null])', fn () => data_get(['a' => 1], [null]));
probe('get-null-segment-mid-path', 'data_get([\'a\' => [\'b\' => 1]], [\'a\', null, \'b\'])', fn () => data_get(['a' => ['b' => 1]], ['a', null, 'b']));
probe('get-wildcard-null-segment', 'data_get([[\'a\' => 1], [\'a\' => 2]], [\'*\', null])', fn () => data_get([['a' => 1], ['a' => 2]], ['*', null]));
probe('get-empty-array-path', 'data_get([\'a\' => 1], [])', fn () => data_get(['a' => 1], []));
probe('get-empty-string', 'data_get([\'\' => \'blank\', \'a\' => 1], \'\')', fn () => data_get(['' => 'blank', 'a' => 1], ''));
probe('get-integer-segment', 'data_get([\'x\', \'y\'], [1])', fn () => data_get(['x', 'y'], [1]));
probe('get-dotted-segment', 'data_get([\'a.b\' => \'literal\', \'a\' => [\'b\' => \'nested\']], [\'a.b\'])', fn () => data_get(['a.b' => 'literal', 'a' => ['b' => 'nested']], ['a.b']));
probe('get-dotted-literal', 'data_get([\'a.b\' => \'literal\', \'a\' => [\'b\' => \'nested\']], \'a.b\')', fn () => data_get(['a.b' => 'literal', 'a' => ['b' => 'nested']], 'a.b'));
probe('get-prototype-names', '$row = [\'constructor\' => \'c\', \'toString\' => \'t\', \'__proto__\' => \'p\']; [data_get($row, \'constructor\'), data_get($row, \'toString\'), data_get($row, \'__proto__\')]', function () {
    $row = ['constructor' => 'c', 'toString' => 't', '__proto__' => 'p'];

    return [data_get($row, 'constructor'), data_get($row, 'toString'), data_get($row, '__proto__')];
});
probe('get-own-property-name', '[data_get([\'hasOwnProperty\' => \'h\'], \'hasOwnProperty\'), data_get([\'a\' => 1], \'hasOwnProperty\')]', fn () => [data_get(['hasOwnProperty' => 'h'], 'hasOwnProperty'), data_get(['a' => 1], 'hasOwnProperty')]);

probe('has-nested-wildcard', 'data_has([\'items\' => [[\'tags\' => [\'a\']]]], \'items.*.tags\')', fn () => data_has(['items' => [['tags' => ['a']]]], 'items.*.tags'));
probe('has-first', 'data_has([\'a\' => [1]], \'a.{first}\')', fn () => data_has(['a' => [1]], 'a.{first}'));
probe('has-escaped-wildcard', 'data_has([\'*\' => 1], \'\\*\')', fn () => data_has(['*' => 1], '\*'));
probe('has-real-wildcard-key', 'data_has([\'*\' => 1], \'*\')', fn () => data_has(['*' => 1], '*'));
probe('has-list-keys', '[data_has([10, 20], \'01\'), data_has([10], \'\'), data_has([10], \'-1\')]', fn () => [data_has([10, 20], '01'), data_has([10], ''), data_has([10], '-1')]);
probe('has-null-path', 'data_has([\'a\' => 1], null)', fn () => data_has(['a' => 1], null));
probe('has-null-segment', 'withDeprecations(fn () => [data_has([\'a\' => 1], [null]), data_has([\'\' => 1], [null])])', fn () => withDeprecations(fn () => [data_has(['a' => 1], [null]), data_has(['' => 1], [null])]));
probe('has-null-segment-mid-path', 'withDeprecations(fn () => [data_has([\'a\' => [\'b\' => 1]], [\'a\', null, \'b\']), data_has([\'a\' => [\'\' => [\'b\' => 1]]], [\'a\', null, \'b\'])])', fn () => withDeprecations(fn () => [data_has(['a' => ['b' => 1]], ['a', null, 'b']), data_has(['a' => ['' => ['b' => 1]]], ['a', null, 'b'])]));
probe('has-empty-array-path', 'data_has([\'a\' => 1], [])', fn () => data_has(['a' => 1], []));

probe('get-float-segment', 'withDeprecations(fn () => data_get([1 => \'integer\', \'1.5\' => \'text\'], [1.5]))', fn () => withDeprecations(fn () => data_get([1 => 'integer', '1.5' => 'text'], [1.5])));
probe('get-array-segment', 'data_get([\'a\' => 1], [[\'a\']])', fn () => data_get(['a' => 1], [['a']]));
probe('get-object-segment', 'data_get([\'a\' => 1], [new stdClass])', fn () => data_get(['a' => 1], [new stdClass]));
probe('get-closure-segment', 'data_get([\'a\' => 1], [fn () => \'a\'])', fn () => data_get(['a' => 1], [fn () => 'a']));
probe('get-class-segment', 'data_get([Gh203Item::class => \'held\'], [Gh203Item::class])', fn () => data_get([Gh203Item::class => 'held'], [Gh203Item::class]));
probe('get-access-property-fallback', 'data_get(new C32D_SelectAccess([\'x\' => 1]), \'a\')', fn () => data_get(new C32D_SelectAccess(['x' => 1]), 'a'));
probe('get-first-arrayable', 'data_get(new Gh203Arrayable, \'{first}\', \'none\')', fn () => data_get(new Gh203Arrayable, '{first}', 'none'));
probe('get-wildcard-null-wildcard', 'data_get([[1, 2], [3]], [\'*\', null, \'*\'])', fn () => data_get([[1, 2], [3]], ['*', null, '*']));
probe('get-boolean-path', '$row = [\'\' => \'blank\', 1 => \'one\']; [data_get($row, false), data_get($row, true)]', function () {
    $row = ['' => 'blank', 1 => 'one'];

    return [data_get($row, false), data_get($row, true)];
});
probe('get-first-iterator', 'data_get(new Gh203Items([10, 20]), \'{first}\', \'none\')', fn () => data_get(new Gh203Items([10, 20]), '{first}', 'none'));
probe('get-last-iterator', 'data_get(new Gh203Items([10, 20]), \'{last}\', \'none\')', fn () => data_get(new Gh203Items([10, 20]), '{last}', 'none'));
probe('get-first-iterable-access', 'data_get(new Gh203IterableAccess([[\'a\' => 1], [\'a\' => 2]]), \'{first}.a\', \'none\')', fn () => data_get(new Gh203IterableAccess([['a' => 1], ['a' => 2]]), '{first}.a', 'none'));
probe('get-last-iterable-access', 'data_get(new Gh203IterableAccess([[\'a\' => 1], [\'a\' => 2]]), \'{last}.a\', \'none\')', fn () => data_get(new Gh203IterableAccess([['a' => 1], ['a' => 2]]), '{last}.a', 'none'));
probe('get-last-unordered-collection', 'data_get(collect([2 => \'c\', 0 => \'a\']), \'{last}\')', fn () => data_get(collect([2 => 'c', 0 => 'a']), '{last}'));
probe('get-true-segment', '$row = [1 => \'one\', \'true\' => \'text\']; [data_get($row, [true]), data_has($row, [true])]', function () {
    $row = [1 => 'one', 'true' => 'text'];

    return [data_get($row, [true]), data_has($row, [true])];
});
probe('get-false-segment', '$row = [0 => \'zero\', \'false\' => \'text\', \'\' => \'blank\']; [data_get($row, [false]), data_has($row, [false])]', function () {
    $row = [0 => 'zero', 'false' => 'text', '' => 'blank'];

    return [data_get($row, [false]), data_has($row, [false])];
});

probe('get-access-integer-segment', 'data_get(new Gh203KeyTypes, [1])', fn () => data_get(new Gh203KeyTypes, [1]));
probe('get-access-float-segment', 'data_get(new Gh203KeyTypes, [1.5])', fn () => data_get(new Gh203KeyTypes, [1.5]));
probe('get-access-boolean-segment', 'data_get(new Gh203KeyTypes, [true])', fn () => data_get(new Gh203KeyTypes, [true]));
probe('get-access-text-segment', 'data_get(new Gh203KeyTypes, [\'1\'])', fn () => data_get(new Gh203KeyTypes, ['1']));
probe('has-access-null-segment', 'data_has(new Gh203KeyTypes, [null])', fn () => data_has(new Gh203KeyTypes, [null]));
probe('get-access-first-segment', 'data_get(new Gh203KeyTypes, \'{first}\')', fn () => data_get(new Gh203KeyTypes, '{first}'));
probe('get-access-last-segment', 'data_get(new Gh203KeyTypes, \'{last}\')', fn () => data_get(new Gh203KeyTypes, '{last}'));
probe('get-enumerable-has-truthy', '[data_get(new Gh203Has([], 1), \'a\', \'def\'), data_get(new Gh203Has([], \'yes\'), \'a\', \'def\')]', fn () => [data_get(new Gh203Has([], 1), 'a', 'def'), data_get(new Gh203Has([], 'yes'), 'a', 'def')]);
probe('get-enumerable-has-falsy', '[data_get(new Gh203Has([], false), \'a\', \'def\'), data_get(new Gh203Has([], null), \'a\', \'def\'), data_get(new Gh203Has([], 0), \'a\', \'def\'), data_get(new Gh203Has([], \'0\'), \'a\', \'def\'), data_get(new Gh203Has([], \'\'), \'a\', \'def\'), data_get(new Gh203Has([], []), \'a\', \'def\')]', fn () => [data_get(new Gh203Has([], false), 'a', 'def'), data_get(new Gh203Has([], null), 'a', 'def'), data_get(new Gh203Has([], 0), 'a', 'def'), data_get(new Gh203Has([], '0'), 'a', 'def'), data_get(new Gh203Has([], ''), 'a', 'def'), data_get(new Gh203Has([], []), 'a', 'def')]);
probe('has-receives-segments', '$items = new Gh203Has; data_get($items, [1]); data_get($items, [1.5]); data_get($items, [true]); data_get($items, [\'1\']); data_has($items, [null]); $items->asked', function () {
    $items = new Gh203Has;

    data_get($items, [1]);
    data_get($items, [1.5]);
    data_get($items, [true]);
    data_get($items, ['1']);
    data_has($items, [null]);

    return $items->asked;
});
probe('get-float-segment-list', 'data_get([\'a\', \'b\'], [1.5], \'def\')', fn () => data_get(['a', 'b'], [1.5], 'def'));

emit();
