import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

/** Die Details stehen jetzt auf der Themenseite unter «Über dieses Thema». */
export const load: PageServerLoad = ({ params }) => {
	redirect(301, `/themen/${params.id}`);
};
