import Service from "@/service/api";

const SubmissionModule = {
    namespaced: true,
    state: {
        submissions: [],
        currentSubmission: null,
    },

    mutations: {
        submissions(state, obj) {
            state.submissions = obj;
        },
        currentSubmission(state, obj) {
            state.currentSubmission = obj;
        }
    },

    actions: {
        get({ commit }, data) {
            return Service.submission('get', data, {})
                .then((response) => {
                    commit("submissions", response.data.data);
                    return response.data.data;
                });
        },
        explore({ commit }, data) {
            return Service.submission('exp', data, {})
                .then((response) => {
                    commit("submissions", response.data.data);
                    return response.data.data;
                });
        },
        create({ commit }, data) {
            return Service.submission('post', data, {});
        },
        update({ state }, data) {
            const existing = Array.isArray(state.submissions) ? state.submissions.find(item => item._id === data._id) : state.submissions;
            const payload = data.assignments && !data.updatedAt && existing?._id === data._id && existing.updatedAt
                ? { ...data, updatedAt: existing.updatedAt } : data;
            return Service.submission('put', payload, {});
        },
        delete({ commit }, data) {
            return Service.submission('delete', data, {});
        },
        upload({ commit }, data) {
            return Service.submission('upload', data, {});
        },
        importExcel({ commit }, data) {
            return Service.submission('import-excel', data, {});
        },
        async submitWork({ dispatch, state }, payload) {
            const { submissionId, assignmentId, artwork } = payload;
            const submission = state.submissions.find(s => s._id === submissionId);
            if (!submission) throw new Error('Submission not found');
            const assignment = submission.assignments?.find(a => a._id === assignmentId);
            if (!assignment) throw new Error('Assignment not found');
            const previous = assignment.artworks?.find(item => item._id === artwork._id);

            const getVal = (field) => {
                if (!field) return '';
                if (typeof field === 'string') return field;
                if (Array.isArray(field)) return field[0]?.value || '';
                return field.en || field.th || '';
            };

            let finalUrls = [];
            if (Array.isArray(artwork._imageItems) && artwork._imageItems.length > 0) {
                const newFiles = artwork._imageItems.filter(entry => entry && entry.file instanceof File).map(entry => entry.file);
                let uploadedUrls = [];
                if (newFiles.length > 0) {
                    const formData = new FormData();
                    formData.append('_id', submissionId);
                    formData.append('assignmentId', assignmentId);
                    if (artwork._id) formData.append('artworkId', artwork._id);
                    formData.append('assignmentTitle', getVal(assignment?.title));
                    formData.append('artworkTitle', getVal(artwork.title));
                    newFiles.slice(0, 5).forEach(file => formData.append('image', file));
                    const uploadRes = await Service.submission('upload', formData);
                    const data = uploadRes && uploadRes.data && uploadRes.data.data;
                    uploadedUrls = Array.isArray(data && data.urls) ? data.urls : (data && data.url ? [data.url] : []);
                }
                let uploadCursor = 0;
                finalUrls = artwork._imageItems
                    .map(entry => {
                        if (entry && entry.file instanceof File) {
                            return uploadedUrls[uploadCursor++] || null;
                        }
                        return entry && typeof entry.url === 'string' && entry.url.trim() ? entry.url.trim() : null;
                    })
                    .filter(Boolean)
                    .slice(0, 5);
            } else {
                let imageUrl = artwork.image !== undefined ? artwork.image : (previous?.image || '');
                if (artwork._image instanceof File) {
                    const formData = new FormData();
                    formData.append('_id', submissionId);
                    formData.append('assignmentId', assignmentId);
                    if (artwork._id) formData.append('artworkId', artwork._id);
                    formData.append('assignmentTitle', getVal(assignment?.title));
                    formData.append('artworkTitle', getVal(artwork.title));
                    formData.append('image', artwork._image);
                    const uploadRes = await Service.submission('upload', formData);
                    imageUrl = uploadRes.data.data.url;
                }
                finalUrls = Array.isArray(artwork.images) && artwork.images.length
                    ? artwork.images
                    : (imageUrl ? [imageUrl] : []);
            }

            const fields = ['_id', 'title', 'description', 'category', 'storage', 'storageDetail', 'technique', 'size', 'price', 'remark'];
            const item = Object.fromEntries(fields.filter(key => artwork[key] !== undefined).map(key => [key, artwork[key]]));
            item.images = finalUrls;
            item.image = finalUrls[0] || '';
            return dispatch('update', { _id: submissionId, assignmentId, artwork: item });
        }
    },

    getters: {
        submissions: state => state.submissions,
        currentSubmission: state => state.currentSubmission,
    },
};

export default SubmissionModule;
