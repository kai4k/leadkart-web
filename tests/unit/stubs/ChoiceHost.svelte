<script lang="ts">
	import { Input } from '#lib/components/ui/input/index.ts';
	import { Textarea } from '#lib/components/ui/textarea/index.ts';
	import { Checkbox } from '#lib/components/ui/checkbox/index.ts';
	import { Switch } from '#lib/components/ui/switch/index.ts';
	import * as RadioGroup from '#lib/components/ui/radio-group/index.ts';
	import * as Tabs from '#lib/components/ui/tabs/index.ts';
	import * as ToggleGroup from '#lib/components/ui/toggle-group/index.ts';
</script>

<Input aria-label="i" />
<Textarea aria-label="t" />
<Checkbox aria-label="c" />
<Switch aria-label="s" />
<RadioGroup.Root value="a" aria-label="r">
	<RadioGroup.Item value="a" aria-label="ra" />
</RadioGroup.Root>
<Tabs.Root value="one">
	<Tabs.List>
		<Tabs.Trigger value="one">One</Tabs.Trigger>
		<Tabs.Trigger value="two">Two</Tabs.Trigger>
	</Tabs.List>
</Tabs.Root>
<ToggleGroup.Root type="single" value="a" variant="segmented" aria-label="g">
	<ToggleGroup.Item value="a">A</ToggleGroup.Item>
	<ToggleGroup.Item value="b">B</ToggleGroup.Item>
</ToggleGroup.Root>
