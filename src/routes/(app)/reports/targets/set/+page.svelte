<script lang="ts">
	// "Set targets" is its own route, so the server guard reads its own entry (`reportsTargetsSet`,
	// orders.targets.manage) rather than the report's (review TGR-M20).
	import { TargetsApp } from '#lib/features/targets/index.ts';
</script>

<TargetsApp view="set" />
